import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as d3 from 'd3';
import { Subtask, SubtaskDependency } from '../../services/subtaskApi';
import api from '../../services/api';
import { format, addDays, differenceInDays, parseISO } from 'date-fns';

interface DependencyGanttViewProps {
  subtasks: Subtask[];
  dependencies: SubtaskDependency[];
  parentTaskId: string;
  selectedSubtaskId?: string;
  onNodeClick?: (subtaskId: string) => void;
  width?: number;
  height?: number;
}

interface GanttBar {
  subtask: Subtask;
  startDate: Date;
  endDate: Date;
  duration: number; // in days
  y: number; // vertical position
  isCritical?: boolean;
  isSelected?: boolean;
}

const DependencyGanttView: React.FC<DependencyGanttViewProps> = ({
  subtasks,
  dependencies,
  parentTaskId,
  selectedSubtaskId,
  onNodeClick,
  width = 1000,
  height = 600
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [criticalPath, setCriticalPath] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [timeScale, setTimeScale] = useState<'day' | 'week' | 'month'>('day');
  const [scrollX, setScrollX] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);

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

  // Calculate Gantt bars
  const ganttBars = useMemo(() => {
    if (subtasks.length === 0) return [];

    // Find the earliest start date
    const allStartDates = subtasks
      .map(s => s.startDate ? parseISO(s.startDate) : null)
      .filter(Boolean) as Date[];
    
    const earliestDate = allStartDates.length > 0
      ? new Date(Math.min(...allStartDates.map(d => d.getTime())))
      : new Date();

    // Calculate bars for each subtask
    const bars: GanttBar[] = subtasks.map((subtask, index) => {
      const startDate = subtask.startDate 
        ? parseISO(subtask.startDate)
        : earliestDate;
      
      // Calculate duration in days
      let duration = 1; // default 1 day
      if (subtask.estimatedHours) {
        duration = Math.ceil(subtask.estimatedHours / 8); // Convert hours to days
      } else if (subtask.dueDate && subtask.startDate) {
        duration = Math.max(1, differenceInDays(parseISO(subtask.dueDate), parseISO(subtask.startDate)));
      }

      const endDate = addDays(startDate, duration - 1);
      const isCritical = criticalPath.includes(subtask.id);
      const isSelected = subtask.id === selectedSubtaskId;

      return {
        subtask,
        startDate,
        endDate,
        duration,
        y: index * 60 + 40, // 60px spacing between bars
        isCritical,
        isSelected
      };
    });

    return bars;
  }, [subtasks, criticalPath, selectedSubtaskId]);

  // Calculate date range
  const dateRange = useMemo(() => {
    if (ganttBars.length === 0) {
      const today = new Date();
      return [today, addDays(today, 30)];
    }

    const allDates = ganttBars.flatMap(bar => [bar.startDate, bar.endDate]);
    const minDate = new Date(Math.min(...allDates.map(d => d.getTime())));
    const maxDate = new Date(Math.max(...allDates.map(d => d.getTime())));
    
    // Add padding
    const padding = differenceInDays(maxDate, minDate) * 0.1;
    return [
      addDays(minDate, -padding),
      addDays(maxDate, padding)
    ];
  }, [ganttBars]);

  useEffect(() => {
    if (!svgRef.current || ganttBars.length === 0) return;

    // Clear previous render
    d3.select(svgRef.current).selectAll('*').remove();
    
    // Remove existing tooltip if any
    d3.select('body').selectAll('.dependency-gantt-tooltip').remove();

    const svg = d3.select(svgRef.current);
    const margin = { top: 60, right: 40, bottom: 40, left: 200 };
    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;

    // Create main container with pan support
    const container = svg.append('g')
      .attr('transform', `translate(${margin.left + panX},${margin.top})`);

    // Create time scale with zoom
    // Zoom works by narrowing the date range (zooming in) or widening it (zooming out)
    const baseDomain = dateRange;
    const domainSpan = baseDomain[1].getTime() - baseDomain[0].getTime();
    const centerTime = baseDomain[0].getTime() + domainSpan / 2;
    const zoomedSpan = domainSpan / zoom;
    
    const zoomedDomain = [
      new Date(centerTime - zoomedSpan / 2),
      new Date(centerTime + zoomedSpan / 2)
    ];
    
    const xScale = d3.scaleTime()
      .domain(zoomedDomain)
      .range([0, chartWidth]);

    // Create y scale for subtasks
    const yScale = d3.scaleBand()
      .domain(subtasks.map(s => s.id))
      .range([0, chartHeight])
      .padding(0.2);

    // Draw grid lines
    const gridLines = container.append('g').attr('class', 'grid-lines');
    
    // Vertical grid lines (time)
    const timeTicks = xScale.ticks(timeScale === 'day' ? 7 : timeScale === 'week' ? 4 : 2);
    gridLines.selectAll('.grid-line-vertical')
      .data(timeTicks)
      .enter()
      .append('line')
      .attr('class', 'grid-line-vertical')
      .attr('x1', d => xScale(d))
      .attr('x2', d => xScale(d))
      .attr('y1', 0)
      .attr('y2', chartHeight)
      .attr('stroke', '#e5e7eb')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '2,2');

    // Horizontal grid lines
    gridLines.selectAll('.grid-line-horizontal')
      .data(subtasks)
      .enter()
      .append('line')
      .attr('class', 'grid-line-horizontal')
      .attr('x1', 0)
      .attr('x2', chartWidth)
      .attr('y1', (d, i) => ganttBars[i].y)
      .attr('y2', (d, i) => ganttBars[i].y)
      .attr('stroke', '#f3f4f6')
      .attr('stroke-width', 1);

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

    // Create tooltip
    const tooltip = d3.select('body').append('div')
      .attr('class', 'dependency-gantt-tooltip')
      .style('position', 'absolute')
      .style('padding', '8px 12px')
      .style('background', 'rgba(0, 0, 0, 0.85)')
      .style('color', 'white')
      .style('border-radius', '6px')
      .style('font-size', '12px')
      .style('pointer-events', 'none')
      .style('opacity', 0)
      .style('z-index', 1000)
      .style('max-width', '300px')
      .style('box-shadow', '0 4px 6px rgba(0, 0, 0, 0.1)');

    // Draw Gantt bars
    const bars = container.append('g').attr('class', 'gantt-bars');
    
    bars.selectAll('.gantt-bar')
      .data(ganttBars)
      .enter()
      .append('rect')
      .attr('class', 'gantt-bar')
      .attr('x', d => xScale(d.startDate))
      .attr('y', d => d.y - 15)
      .attr('width', d => {
        const width = xScale(d.endDate) - xScale(d.startDate);
        return Math.max(4, width); // Minimum 4px width
      })
      .attr('height', 30)
      .attr('rx', 4)
      .attr('fill', d => getStatusColor(d.subtask.status))
      .attr('stroke', d => {
        if (d.isSelected) return '#3b82f6';
        if (d.isCritical) return '#f59e0b';
        return '#ffffff';
      })
      .attr('stroke-width', d => d.isSelected ? 3 : d.isCritical ? 2 : 1)
      .attr('opacity', 0.9)
      .style('cursor', 'pointer')
      .on('click', (event, d) => {
        event.stopPropagation();
        if (onNodeClick) {
          onNodeClick(d.subtask.id);
        }
      })
      .on('mouseover', function(event, d) {
        d3.select(this)
          .attr('opacity', 1)
          .attr('stroke-width', 3);
        
        // Show tooltip
        const days = d.duration;
        const startDateStr = format(d.startDate, 'MMM dd, yyyy');
        const endDateStr = format(d.endDate, 'MMM dd, yyyy');
        
        tooltip
          .html(`
            <div style="font-weight: 600; margin-bottom: 4px;">${d.subtask.title}</div>
            <div style="font-size: 11px; opacity: 0.9;">
              <div>Status: <strong>${d.subtask.status.replace('_', ' ')}</strong></div>
              <div>Duration: <strong>${days} day${days !== 1 ? 's' : ''}</strong></div>
              <div>Start: ${startDateStr}</div>
              <div>End: ${endDateStr}</div>
              ${d.subtask.assignee ? `<div>Assignee: ${d.subtask.assignee.name}</div>` : ''}
              ${d.isCritical ? '<div style="color: #f59e0b; margin-top: 4px;">⚠️ Critical Path</div>' : ''}
            </div>
          `)
          .style('opacity', 1);
      })
      .on('mousemove', function(event) {
        tooltip
          .style('left', (event.pageX + 10) + 'px')
          .style('top', (event.pageY - 10) + 'px');
      })
      .on('mouseout', function(event, d) {
        d3.select(this)
          .attr('opacity', 0.9)
          .attr('stroke-width', d.isSelected ? 3 : d.isCritical ? 2 : 1);
        tooltip.style('opacity', 0);
      });

    // Draw dependency arrows
    const arrows = container.append('g').attr('class', 'dependency-arrows');
    
    dependencies.forEach(dep => {
      const sourceBar = ganttBars.find(b => b.subtask.id === dep.dependsOnId);
      const targetBar = ganttBars.find(b => b.subtask.id === dep.subtaskId);
      
      if (!sourceBar || !targetBar) return;

      // Calculate arrow start and end points based on dependency type
      let sourceX: number, sourceY: number, targetX: number, targetY: number;
      
      switch (dep.type) {
        case 'finish_to_start':
          // Source ends, target starts
          sourceX = xScale(sourceBar.endDate);
          sourceY = sourceBar.y;
          targetX = xScale(targetBar.startDate);
          targetY = targetBar.y;
          break;
        case 'start_to_start':
          // Both start at the same time
          sourceX = xScale(sourceBar.startDate);
          sourceY = sourceBar.y;
          targetX = xScale(targetBar.startDate);
          targetY = targetBar.y;
          break;
        case 'finish_to_finish':
          // Both finish at the same time
          sourceX = xScale(sourceBar.endDate);
          sourceY = sourceBar.y;
          targetX = xScale(targetBar.endDate);
          targetY = targetBar.y;
          break;
        case 'start_to_finish':
          // Source starts, target finishes
          sourceX = xScale(sourceBar.startDate);
          sourceY = sourceBar.y;
          targetX = xScale(targetBar.endDate);
          targetY = targetBar.y;
          break;
        default:
          // Default to finish_to_start
          sourceX = xScale(sourceBar.endDate);
          sourceY = sourceBar.y;
          targetX = xScale(targetBar.startDate);
          targetY = targetBar.y;
      }
      
      // Check if this dependency is on critical path
      const isCritical = criticalPath.includes(dep.dependsOnId) && 
                        criticalPath.includes(dep.subtaskId) &&
                        criticalPath.indexOf(dep.dependsOnId) + 1 === criticalPath.indexOf(dep.subtaskId);

      // Create curved path for better visibility (only if bars are far apart vertically)
      const verticalDistance = Math.abs(targetY - sourceY);
      let pathData: string;
      
      if (verticalDistance > 40) {
        // Use curved path for better visibility
        const midX = (sourceX + targetX) / 2;
        const offsetY = verticalDistance * 0.3; // Curve offset
        const controlY = sourceY < targetY 
          ? Math.min(sourceY, targetY) - offsetY 
          : Math.max(sourceY, targetY) + offsetY;
        pathData = `M ${sourceX} ${sourceY} Q ${midX} ${controlY} ${targetX} ${targetY}`;
      } else {
        // Use straight line for close bars
        pathData = `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;
      }
      
      arrows.append('path')
        .attr('d', pathData)
        .attr('stroke', isCritical ? '#f59e0b' : '#6b7280')
        .attr('stroke-width', isCritical ? 3 : 2)
        .attr('stroke-dasharray', dep.type === 'start_to_start' || dep.type === 'finish_to_finish' ? '5,5' : 'none')
        .attr('fill', 'none')
        .attr('marker-end', 'url(#arrowhead)')
        .style('opacity', 0.7)
        .on('mouseover', function() {
          d3.select(this).attr('opacity', 1).attr('stroke-width', (isCritical ? 3 : 2) + 1);
        })
        .on('mouseout', function() {
          d3.select(this).attr('opacity', 0.7).attr('stroke-width', isCritical ? 3 : 2);
        });

      // Add dependency type label
      const midX = (sourceX + targetX) / 2;
      const midY = (sourceY + targetY) / 2;
      
      arrows.append('text')
        .attr('x', midX)
        .attr('y', midY - 5)
        .attr('text-anchor', 'middle')
        .attr('font-size', '10px')
        .attr('fill', '#6b7280')
        .attr('background', 'white')
        .text(() => {
          const typeMap: Record<string, string> = {
            'finish_to_start': 'FS',
            'start_to_start': 'SS',
            'finish_to_finish': 'FF',
            'start_to_finish': 'SF'
          };
          return typeMap[dep.type] || dep.type.substring(0, 2).toUpperCase();
        })
        .style('pointer-events', 'none');
    });

    // Draw arrow marker
    const defs = svg.append('defs');
    defs.append('marker')
      .attr('id', 'arrowhead')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 8)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#6b7280');

    // Draw labels (subtask names)
    const labels = container.append('g').attr('class', 'labels');
    
    labels.selectAll('.subtask-label')
      .data(ganttBars)
      .enter()
      .append('text')
      .attr('class', 'subtask-label')
      .attr('x', -10)
      .attr('y', d => d.y + 5)
      .attr('text-anchor', 'end')
      .attr('font-size', '12px')
      .attr('fill', '#1f2937')
      .attr('font-weight', d => d.isSelected ? 'bold' : 'normal')
      .text(d => {
        const title = d.subtask.title;
        return title.length > 25 ? title.substring(0, 25) + '...' : title;
      })
      .style('cursor', 'pointer')
      .on('click', (event, d) => {
        event.stopPropagation();
        if (onNodeClick) {
          onNodeClick(d.subtask.id);
        }
      });

    // Draw time axis
    const xAxis = d3.axisBottom(xScale)
      .ticks(timeScale === 'day' ? 7 : timeScale === 'week' ? 4 : 2)
      .tickFormat(d => {
        if (timeScale === 'day') return format(d as Date, 'MMM dd');
        if (timeScale === 'week') return format(d as Date, 'MMM dd');
        return format(d as Date, 'MMM yyyy');
      });

    container.append('g')
      .attr('class', 'x-axis')
      .attr('transform', `translate(0,${chartHeight})`)
      .call(xAxis)
      .selectAll('text')
      .attr('fill', '#6b7280')
      .attr('font-size', '11px');

    // Draw today line
    const today = new Date();
    if (xScale(today) >= 0 && xScale(today) <= chartWidth) {
      container.append('line')
        .attr('class', 'today-line')
        .attr('x1', xScale(today))
        .attr('x2', xScale(today))
        .attr('y1', 0)
        .attr('y2', chartHeight)
        .attr('stroke', '#3b82f6')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '5,5');

      container.append('text')
        .attr('x', xScale(today) + 5)
        .attr('y', -5)
        .attr('font-size', '10px')
        .attr('fill', '#3b82f6')
        .attr('font-weight', 'bold')
        .text('Today');
    }

    // Cleanup
    return () => {
      tooltip.remove();
    };
  }, [ganttBars, dependencies, dateRange, width, height, timeScale, criticalPath, selectedSubtaskId, onNodeClick, zoom, panX]);

  // Zoom handlers
  const handleZoomIn = () => {
    setZoom(prev => Math.min(prev * 1.2, 5)); // Max 5x zoom
  };

  const handleZoomOut = () => {
    setZoom(prev => Math.max(prev / 1.2, 0.5)); // Min 0.5x zoom
  };

  const handleResetZoom = () => {
    setZoom(1);
    setPanX(0);
  };

  // Mouse wheel zoom
  useEffect(() => {
    if (!svgRef.current) return;

    const svgElement = svgRef.current;
    
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      
      if (event.ctrlKey || event.metaKey) {
        // Zoom with Ctrl/Cmd + wheel
        const delta = event.deltaY > 0 ? 0.9 : 1.1;
        setZoom(prev => {
          const newZoom = prev * delta;
          return Math.max(0.5, Math.min(5, newZoom));
        });
      } else {
        // Pan with wheel (horizontal scroll)
        setPanX(prev => {
          const newPanX = prev - event.deltaY;
          const maxPan = width * 0.5; // Limit panning
          return Math.max(-maxPan, Math.min(maxPan, newPanX));
        });
      }
    };

    svgElement.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      svgElement.removeEventListener('wheel', handleWheel);
    };
  }, [width]);

  return (
    <div className="relative w-full h-full bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700">
      {/* Controls */}
      <div className="absolute top-4 right-4 z-10 flex flex-col gap-2 opacity-60 hover:opacity-100 transition-opacity duration-200">
        {/* Zoom Controls */}
        <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-lg shadow-lg border border-slate-200 dark:border-slate-700 p-2 flex flex-col gap-1">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Zoom</div>
          <div className="flex gap-1">
            <button
              onClick={handleZoomIn}
              className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-700 transition flex-1"
              title="Zoom In (Ctrl + Scroll)"
            >
              <svg className="w-4 h-4 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <button
              onClick={handleZoomOut}
              className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-700 transition flex-1"
              title="Zoom Out (Ctrl + Scroll)"
            >
              <svg className="w-4 h-4 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
              </svg>
            </button>
            <button
              onClick={handleResetZoom}
              className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-700 transition flex-1"
              title="Reset Zoom"
            >
              <svg className="w-4 h-4 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 text-center mt-1">
            {Math.round(zoom * 100)}%
          </div>
        </div>

        {/* Time Scale */}
        <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-lg shadow-lg border border-slate-200 dark:border-slate-700 p-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Time Scale</div>
          <select
            value={timeScale}
            onChange={(e) => setTimeScale(e.target.value as any)}
            className="w-full text-xs px-2 py-1 border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100"
          >
            <option value="day">Day</option>
            <option value="week">Week</option>
            <option value="month">Month</option>
          </select>
        </div>
      </div>

      <svg
        ref={svgRef}
        width={width}
        height={height}
        className="w-full h-full"
        style={{ cursor: 'default' }}
      />

      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/50 dark:bg-slate-900/50 z-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      )}

      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-lg shadow-lg p-3 border border-slate-200 dark:border-slate-700 text-xs z-10 opacity-60 hover:opacity-100 transition-opacity duration-200">
        <div className="font-semibold mb-2 text-slate-900 dark:text-slate-100">Legend</div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="w-4 h-3 rounded bg-green-500"></div>
            <span className="text-slate-600 dark:text-slate-400">Completed</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-3 rounded bg-amber-500"></div>
            <span className="text-slate-600 dark:text-slate-400">In Progress</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-3 rounded bg-red-500"></div>
            <span className="text-slate-600 dark:text-slate-400">Blocked</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-3 rounded bg-gray-500"></div>
            <span className="text-slate-600 dark:text-slate-400">Pending</span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <div className="w-8 h-0.5 bg-amber-500" style={{ borderTop: '2px solid #f59e0b' }}></div>
              <span className="text-slate-600 dark:text-slate-400">Critical Path</span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <div className="w-4 h-0.5 border-t-2 border-blue-500 border-dashed"></div>
              <span className="text-slate-600 dark:text-slate-400">Today</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DependencyGanttView;

