import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as d3 from 'd3';
import { Subtask, SubtaskDependency } from '../../services/subtaskApi';
import api from '../../services/api';

interface DependencyGraphViewProps {
  subtasks: Subtask[];
  dependencies: SubtaskDependency[];
  parentTaskId: string;
  selectedSubtaskId?: string;
  onNodeClick?: (subtaskId: string) => void;
  width?: number;
  height?: number;
}

interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  subtask: Subtask;
  isSelected?: boolean;
  isCritical?: boolean;
}

interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  id: string;
  dependency: SubtaskDependency;
  type: 'finish_to_start' | 'start_to_start' | 'finish_to_finish' | 'start_to_finish';
}

const DependencyGraphView: React.FC<DependencyGraphViewProps> = ({
  subtasks,
  dependencies,
  parentTaskId,
  selectedSubtaskId,
  onNodeClick,
  width = 800,
  height = 600
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const simulationRef = useRef<d3.Simulation<GraphNode, GraphLink> | null>(null);
  const [zoom, setZoom] = useState(1);
  const [layout, setLayout] = useState<'force' | 'hierarchical' | 'circular'>('force');
  const [showCriticalPath, setShowCriticalPath] = useState(true);
  const [criticalPath, setCriticalPath] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch critical path
  useEffect(() => {
    const fetchCriticalPath = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/subtasks/tasks/${parentTaskId}/critical-path`);
        if (response.data?.criticalPath) {
          const pathIds = response.data.criticalPath.map((item: any) => item.subtaskId);
          setCriticalPath(pathIds);
        }
      } catch (error) {
        console.error('Failed to fetch critical path:', error);
      } finally {
        setLoading(false);
      }
    };

    if (parentTaskId) {
      fetchCriticalPath();
    }
  }, [parentTaskId, subtasks.length]);

  useEffect(() => {
    if (!svgRef.current || subtasks.length === 0) return;

    // Clear previous render
    d3.select(svgRef.current).selectAll('*').remove();
    
    // Remove existing tooltip if any
    d3.select('body').selectAll('.dependency-graph-tooltip').remove();

    const svg = d3.select(svgRef.current);
    const container = svg.append('g');

    // Create zoom behavior
    const zoomBehavior = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 3])
      .on('zoom', (event) => {
        container.attr('transform', event.transform);
        setZoom(event.transform.k);
      });

    svg.call(zoomBehavior);

    // Prepare nodes
    const nodes: GraphNode[] = subtasks.map(subtask => ({
      id: subtask.id,
      subtask,
      isSelected: subtask.id === selectedSubtaskId,
      isCritical: showCriticalPath && criticalPath.includes(subtask.id)
    }));

    // Prepare links
    const links: GraphLink[] = dependencies.map(dep => {
      const sourceNode = nodes.find(n => n.id === dep.dependsOnId);
      const targetNode = nodes.find(n => n.id === dep.subtaskId);
      
      return {
        id: dep.id,
        source: sourceNode || dep.dependsOnId,
        target: targetNode || dep.subtaskId,
        dependency: dep,
        type: dep.type as any
      };
    }).filter(link => link.source && link.target);

    // Create force simulation based on layout
    let simulation: d3.Simulation<GraphNode, GraphLink>;
    
    if (layout === 'hierarchical') {
      // Hierarchical layout: top to bottom
      const levels = calculateHierarchicalLevels(nodes, links);
      nodes.forEach(node => {
        const level = levels.get(node.id) || 0;
        node.y = level * 150;
        node.x = width / 2;
      });
      
      simulation = d3.forceSimulation<GraphNode>(nodes)
        .force('link', d3.forceLink<GraphNode, GraphLink>(links)
          .id(d => d.id)
          .distance(120)
          .strength(0.8)
        )
        .force('charge', d3.forceManyBody().strength(-200))
        .force('x', d3.forceX(width / 2).strength(0.3))
        .force('collision', d3.forceCollide().radius(60));
    } else if (layout === 'circular') {
      // Circular layout
      const radius = Math.min(width, height) / 3;
      const angleStep = (2 * Math.PI) / nodes.length;
      nodes.forEach((node, i) => {
        const angle = i * angleStep;
        node.x = width / 2 + radius * Math.cos(angle);
        node.y = height / 2 + radius * Math.sin(angle);
      });
      
      simulation = d3.forceSimulation<GraphNode>(nodes)
        .force('link', d3.forceLink<GraphNode, GraphLink>(links)
          .id(d => d.id)
          .distance(100)
          .strength(0.5)
        )
        .force('charge', d3.forceManyBody().strength(-150))
        .force('center', d3.forceCenter(width / 2, height / 2))
        .force('collision', d3.forceCollide().radius(50));
    } else {
      // Force-directed layout (default)
      simulation = d3.forceSimulation<GraphNode>(nodes)
        .force('link', d3.forceLink<GraphNode, GraphLink>(links)
          .id(d => d.id)
          .distance(150)
          .strength(0.5)
        )
        .force('charge', d3.forceManyBody().strength(-300))
        .force('center', d3.forceCenter(width / 2, height / 2))
        .force('collision', d3.forceCollide().radius(50));
    }

    simulationRef.current = simulation;

    // Get status color
    const getStatusColor = (status: string): string => {
      switch (status) {
        case 'completed':
          return '#10b981'; // green
        case 'in_progress':
          return '#f59e0b'; // amber
        case 'blocked':
          return '#ef4444'; // red
        case 'pending':
          return '#6b7280'; // gray
        default:
          return '#9ca3af';
      }
    };

    // Get dependency type style
    const getDependencyStyle = (type: string, isSatisfied: boolean) => {
      const styles: Record<string, { stroke: string; strokeDasharray?: string; strokeWidth: number }> = {
        finish_to_start: {
          stroke: isSatisfied ? '#10b981' : '#ef4444',
          strokeWidth: 2
        },
        start_to_start: {
          stroke: isSatisfied ? '#3b82f6' : '#f59e0b',
          strokeDasharray: '5,5',
          strokeWidth: 2
        },
        finish_to_finish: {
          stroke: isSatisfied ? '#8b5cf6' : '#a855f7',
          strokeDasharray: '3,3',
          strokeWidth: 2
        },
        start_to_finish: {
          stroke: isSatisfied ? '#ec4899' : '#f472b6',
          strokeDasharray: '8,4',
          strokeWidth: 2
        }
      };
      return styles[type] || { stroke: '#6b7280', strokeWidth: 1 };
    };

    // Check if link is on critical path
    const isCriticalLink = (link: GraphLink): boolean => {
      if (!showCriticalPath) return false;
      const sourceId = typeof link.source === 'object' ? link.source.id : link.source;
      const targetId = typeof link.target === 'object' ? link.target.id : link.target;
      const sourceIndex = criticalPath.indexOf(sourceId);
      const targetIndex = criticalPath.indexOf(targetId);
      return sourceIndex !== -1 && targetIndex !== -1 && targetIndex === sourceIndex + 1;
    };

    // Draw links (edges)
    const link = container.append('g')
      .attr('class', 'links')
      .selectAll('line')
      .data(links)
      .enter()
      .append('line')
      .attr('stroke', d => {
        if (isCriticalLink(d)) return '#f59e0b'; // Amber for critical path
        const sourceNode = d.source as GraphNode;
        const isSatisfied = sourceNode.subtask?.status === 'completed' || 
                           (d.type === 'start_to_start' && sourceNode.subtask?.status !== 'pending');
        return getDependencyStyle(d.type, isSatisfied).stroke;
      })
      .attr('stroke-width', d => {
        if (isCriticalLink(d)) return 3; // Thicker for critical path
        const sourceNode = d.source as GraphNode;
        const isSatisfied = sourceNode.subtask?.status === 'completed' || 
                           (d.type === 'start_to_start' && sourceNode.subtask?.status !== 'pending');
        return getDependencyStyle(d.type, isSatisfied).strokeWidth;
      })
      .attr('stroke-dasharray', d => {
        if (isCriticalLink(d)) return 'none'; // Solid for critical path
        const sourceNode = d.source as GraphNode;
        const isSatisfied = sourceNode.subtask?.status === 'completed' || 
                           (d.type === 'start_to_start' && sourceNode.subtask?.status !== 'pending');
        return getDependencyStyle(d.type, isSatisfied).strokeDasharray;
      })
      .attr('marker-end', 'url(#arrowhead)');

    // Draw arrow markers
    const defs = svg.append('defs');
    const arrowMarker = defs.append('marker')
      .attr('id', 'arrowhead')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 25)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#6b7280');

    // Add edge labels (dependency type)
    const edgeLabels = container.append('g')
      .attr('class', 'edge-labels')
      .selectAll('text')
      .data(links)
      .enter()
      .append('text')
      .attr('class', 'edge-label')
      .attr('font-size', '10px')
      .attr('fill', '#6b7280')
      .attr('text-anchor', 'middle')
      .attr('pointer-events', 'none')
      .text(d => {
        const typeMap: Record<string, string> = {
          'finish_to_start': 'FS',
          'start_to_start': 'SS',
          'finish_to_finish': 'FF',
          'start_to_finish': 'SF'
        };
        return typeMap[d.type] || d.type.substring(0, 2).toUpperCase();
      })
      .style('opacity', 0.7);

    // Draw nodes
    const node = container.append('g')
      .attr('class', 'nodes')
      .selectAll('g')
      .data(nodes)
      .enter()
      .append('g')
      .attr('class', 'node')
      .call(d3.drag<SVGGElement, GraphNode>()
        .on('start', dragStarted)
        .on('drag', dragged)
        .on('end', dragEnded)
      )
      .on('click', (event, d) => {
        event.stopPropagation();
        if (onNodeClick) {
          onNodeClick(d.id);
        }
      })
      .on('mouseover', function(event, d) {
        // Highlight connected nodes
        const connectedNodeIds = new Set<string>();
        links.forEach(link => {
          const sourceId = typeof link.source === 'object' ? link.source.id : link.source;
          const targetId = typeof link.target === 'object' ? link.target.id : link.target;
          if (sourceId === d.id) connectedNodeIds.add(targetId);
          if (targetId === d.id) connectedNodeIds.add(sourceId);
        });

        d3.select(this).select('circle').attr('stroke-width', 3);
        link.attr('opacity', l => {
          const sourceId = typeof l.source === 'object' ? l.source.id : l.source;
          const targetId = typeof l.target === 'object' ? l.target.id : l.target;
          return (sourceId === d.id || targetId === d.id) ? 1 : 0.2;
        });
        node.select('circle').attr('opacity', n => 
          n.id === d.id || connectedNodeIds.has(n.id) ? 1 : 0.3
        );
      })
      .on('mouseout', function() {
        d3.select(this).select('circle').attr('stroke-width', 2);
        link.attr('opacity', 1);
        node.select('circle').attr('opacity', 1);
      });

    // Calculate node size based on priority and estimated duration
    const getNodeSize = (d: GraphNode): number => {
      let baseSize = 20;
      
      // Size based on priority
      if (d.subtask.priority === 'high') baseSize += 5;
      else if (d.subtask.priority === 'low') baseSize -= 3;
      
      // Size based on estimated duration (if available)
      if (d.subtask.estimatedHours) {
        const days = d.subtask.estimatedHours / 8;
        if (days > 5) baseSize += 3;
        else if (days > 2) baseSize += 1;
      }
      
      // Size based on status
      if (d.subtask.status === 'blocked') baseSize += 2;
      if (d.subtask.status === 'completed') baseSize -= 2;
      
      return Math.max(15, Math.min(30, baseSize));
    };

    // Add circles for nodes
    node.append('circle')
      .attr('r', getNodeSize)
      .attr('fill', d => getStatusColor(d.subtask.status))
      .attr('stroke', d => d.isSelected ? '#3b82f6' : d.isCritical ? '#f59e0b' : '#ffffff')
      .attr('stroke-width', d => d.isSelected ? 3 : d.isCritical ? 2 : 2)
      .attr('opacity', 0.9)
      .style('cursor', 'pointer');

    // Add labels
    node.append('text')
      .text(d => d.subtask.title.length > 20 ? d.subtask.title.substring(0, 20) + '...' : d.subtask.title)
      .attr('dx', 0)
      .attr('dy', 35)
      .attr('text-anchor', 'middle')
      .attr('font-size', '12px')
      .attr('fill', '#1f2937')
      .attr('font-weight', d => d.isSelected ? 'bold' : 'normal')
      .style('pointer-events', 'none');

    // Add status badge
    node.append('text')
      .text(d => {
        const status = d.subtask.status.replace('_', ' ');
        return status.charAt(0).toUpperCase() + status.slice(1);
      })
      .attr('dx', 0)
      .attr('dy', 50)
      .attr('text-anchor', 'middle')
      .attr('font-size', '10px')
      .attr('fill', '#6b7280')
      .style('pointer-events', 'none');

    // Create tooltip
    const tooltip = d3.select('body').append('div')
      .attr('class', 'dependency-graph-tooltip')
      .style('position', 'absolute')
      .style('padding', '8px 12px')
      .style('background', 'rgba(0, 0, 0, 0.85)')
      .style('color', 'white')
      .style('border-radius', '6px')
      .style('font-size', '12px')
      .style('pointer-events', 'none')
      .style('opacity', 0)
      .style('z-index', 1000)
      .style('max-width', '250px')
      .style('box-shadow', '0 4px 6px rgba(0, 0, 0, 0.1)');

    // Add tooltip to edges
    link.on('mouseover', function(event, d) {
      const sourceNode = d.source as GraphNode;
      const targetNode = d.target as GraphNode;
      const typeLabels: Record<string, string> = {
        'finish_to_start': 'Finish-to-Start',
        'start_to_start': 'Start-to-Start',
        'finish_to_finish': 'Finish-to-Finish',
        'start_to_finish': 'Start-to-Finish'
      };
      
      tooltip
        .html(`
          <div style="font-weight: 600; margin-bottom: 4px;">${typeLabels[d.type] || d.type}</div>
          <div style="font-size: 11px; opacity: 0.9;">
            <div><strong>${sourceNode.subtask.title}</strong></div>
            <div style="margin: 4px 0;">↓</div>
            <div><strong>${targetNode.subtask.title}</strong></div>
          </div>
        `)
        .style('opacity', 1);
    })
    .on('mousemove', function(event) {
      tooltip
        .style('left', (event.pageX + 10) + 'px')
        .style('top', (event.pageY - 10) + 'px');
    })
    .on('mouseout', function() {
      tooltip.style('opacity', 0);
    });

    // Update positions on simulation tick
    simulation.on('tick', () => {
      link
        .attr('x1', d => (d.source as GraphNode).x || 0)
        .attr('y1', d => (d.source as GraphNode).y || 0)
        .attr('x2', d => (d.target as GraphNode).x || 0)
        .attr('y2', d => (d.target as GraphNode).y || 0);

      // Update edge label positions
      edgeLabels
        .attr('x', d => {
          const source = d.source as GraphNode;
          const target = d.target as GraphNode;
          return ((source.x || 0) + (target.x || 0)) / 2;
        })
        .attr('y', d => {
          const source = d.source as GraphNode;
          const target = d.target as GraphNode;
          return ((source.y || 0) + (target.y || 0)) / 2;
        });

      node.attr('transform', d => `translate(${d.x || 0},${d.y || 0})`);
    });

    // Drag functions
    function dragStarted(event: d3.D3DragEvent<SVGGElement, GraphNode, GraphNode>, d: GraphNode) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(event: d3.D3DragEvent<SVGGElement, GraphNode, GraphNode>, d: GraphNode) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragEnded(event: d3.D3DragEvent<SVGGElement, GraphNode, GraphNode>, d: GraphNode) {
      if (!event.active) simulation.alphaTarget(0);
      d.fx = null;
      d.fy = null;
    }

    // Cleanup
    return () => {
      simulation.stop();
      tooltip.remove();
    };
  }, [subtasks, dependencies, selectedSubtaskId, onNodeClick, width, height, layout, showCriticalPath, criticalPath]);

  // Calculate hierarchical levels for top-to-bottom layout
  const calculateHierarchicalLevels = (
    nodes: GraphNode[],
    links: GraphLink[]
  ): Map<string, number> => {
    const levels = new Map<string, number>();
    const visited = new Set<string>();
    
    // Find root nodes (nodes with no incoming edges)
    const hasIncoming = new Set(links.map(l => {
      const targetId = typeof l.target === 'object' ? l.target.id : l.target;
      return targetId;
    }));
    
    const rootNodes = nodes.filter(n => !hasIncoming.has(n.id));
    
    // BFS to assign levels
    const queue: Array<{ node: GraphNode; level: number }> = 
      rootNodes.map(n => ({ node: n, level: 0 }));
    
    while (queue.length > 0) {
      const { node, level } = queue.shift()!;
      if (visited.has(node.id)) continue;
      
      visited.add(node.id);
      levels.set(node.id, level);
      
      // Find children (nodes this node points to)
      const children = links
        .filter(l => {
          const sourceId = typeof l.source === 'object' ? l.source.id : l.source;
          return sourceId === node.id;
        })
        .map(l => {
          const targetId = typeof l.target === 'object' ? (l.target as GraphNode).id : l.target;
          return nodes.find(n => n.id === targetId);
        })
        .filter(Boolean) as GraphNode[];
      
      children.forEach(child => {
        if (!visited.has(child.id)) {
          queue.push({ node: child, level: level + 1 });
        }
      });
    }
    
    // Assign level 0 to unvisited nodes
    nodes.forEach(node => {
      if (!visited.has(node.id)) {
        levels.set(node.id, 0);
      }
    });
    
    return levels;
  };

  // Reset zoom and pan
  const handleReset = useCallback(() => {
    if (svgRef.current) {
      const svg = d3.select(svgRef.current);
      svg.transition()
        .duration(750)
        .call(
          svg.property('__zoom', d3.zoomIdentity) as any
        );
      setZoom(1);
    }
  }, []);

  // Zoom in
  const handleZoomIn = useCallback(() => {
    if (svgRef.current) {
      const svg = d3.select(svgRef.current);
      svg.transition()
        .duration(200)
        .call(
          (svg.property('__zoom') as d3.ZoomBehavior<SVGSVGElement, unknown>).scaleBy as any,
          1.5
        );
    }
  }, []);

  // Zoom out
  const handleZoomOut = useCallback(() => {
    if (svgRef.current) {
      const svg = d3.select(svgRef.current);
      svg.transition()
        .duration(200)
        .call(
          (svg.property('__zoom') as d3.ZoomBehavior<SVGSVGElement, unknown>).scaleBy as any,
          1 / 1.5
        );
    }
  }, []);

  // Restart simulation
  const handleRestartSimulation = useCallback(() => {
    if (simulationRef.current) {
      simulationRef.current.alpha(1).restart();
    }
  }, []);

  return (
    <div className="relative w-full h-full bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700">
      {/* Controls */}
      <div className="absolute top-4 left-4 z-10 flex flex-col gap-2 opacity-60 hover:opacity-100 transition-opacity duration-200">
        <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-lg shadow-lg border border-slate-200 dark:border-slate-700 p-2 flex flex-col gap-1">
          <button
            onClick={handleZoomIn}
            className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            title="Zoom In"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>
          <button
            onClick={handleZoomOut}
            className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            title="Zoom Out"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
            </svg>
          </button>
          <button
            onClick={handleReset}
            className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            title="Reset View"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
          <button
            onClick={handleRestartSimulation}
            className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            title="Restart Layout"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>
        
        {/* Layout Options */}
        <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-lg shadow-lg border border-slate-200 dark:border-slate-700 p-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Layout</div>
          <select
            value={layout}
            onChange={(e) => setLayout(e.target.value as any)}
            className="w-full text-xs px-2 py-1 border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100"
          >
            <option value="force">Force-Directed</option>
            <option value="hierarchical">Hierarchical</option>
            <option value="circular">Circular</option>
          </select>
        </div>

        {/* Critical Path Toggle */}
        <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-lg shadow-lg border border-slate-200 dark:border-slate-700 p-2">
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={showCriticalPath}
              onChange={(e) => setShowCriticalPath(e.target.checked)}
              className="rounded"
            />
            <span className="text-slate-700 dark:text-slate-300">Show Critical Path</span>
          </label>
        </div>
      </div>

      <svg
        ref={svgRef}
        width={width}
        height={height}
        className="w-full h-full"
        style={{ cursor: 'grab' }}
      />
      
      {/* Legend */}
      <div className="absolute top-4 right-4 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-lg shadow-lg p-4 border border-slate-200 dark:border-slate-700 text-xs z-10 opacity-60 hover:opacity-100 transition-opacity duration-200">
        <div className="font-semibold mb-2 text-slate-900 dark:text-slate-100">Legend</div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-green-500"></div>
            <span className="text-slate-600 dark:text-slate-400">Completed</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-amber-500"></div>
            <span className="text-slate-600 dark:text-slate-400">In Progress</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-red-500"></div>
            <span className="text-slate-600 dark:text-slate-400">Blocked</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-gray-500"></div>
            <span className="text-slate-600 dark:text-slate-400">Pending</span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-0.5 bg-green-500"></div>
              <span className="text-slate-600 dark:text-slate-400">FS</span>
            </div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-0.5 bg-blue-500 border-dashed border-t-2"></div>
              <span className="text-slate-600 dark:text-slate-400">SS</span>
            </div>
            {showCriticalPath && (
              <div className="flex items-center gap-2 mt-2">
                <div className="w-8 h-0.5 bg-amber-500" style={{ borderTop: '3px solid #f59e0b' }}></div>
                <span className="text-slate-600 dark:text-slate-400">Critical Path</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/50 dark:bg-slate-900/50 z-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      )}
    </div>
  );
};

export default DependencyGraphView;

