import { Response } from 'express';
import prisma from '../database';
import { AuthRequest } from '../middleware/auth';
import { getPlanLimits } from '../services/subscriptionPlans';
import { getOrganizationUsage } from '../services/userLimitService';

// Get all organizations (Super Admin only)
export const getAllOrganizations = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { search, status, plan, page = 1, limit = 20 } = req.query;

    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { slug: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    if (status) {
      where.status = status;
    }

    if (plan) {
      where.plan = plan;
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [organizations, total] = await Promise.all([
      prisma.organization.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: {
              users: true,
              projects: true,
            },
          },
          subscriptions: {
            where: { status: 'active' },
            take: 1,
          },
        },
      }),
      prisma.organization.count({ where }),
    ]);

    res.json({
      organizations,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error: any) {
    console.error('Get organizations error:', error);
    res.status(500).json({ error: 'Failed to fetch organizations' });
  }
};

// Get organization by ID (Super Admin only)
export const getOrganizationById = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;

    const organization = await prisma.organization.findUnique({
      where: { id },
      include: {
        users: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            active: true,
            createdAt: true,
          },
          take: 10,
        },
        projects: {
          select: {
            id: true,
            name: true,
            isArchived: true,
            createdAt: true,
          },
          take: 10,
        },
        subscriptions: {
          orderBy: { createdAt: 'desc' },
        },
        organizationFeatures: true,
        _count: {
          select: {
            users: true,
            projects: true,
            departments: true,
          },
        },
      },
    });

    if (!organization) {
      res.status(404).json({ error: 'Organization not found' });
      return;
    }

    const usage = await getOrganizationUsage(id);

    res.json({
      organization,
      usage,
    });
  } catch (error: any) {
    console.error('Get organization error:', error);
    res.status(500).json({ error: 'Failed to fetch organization' });
  }
};

// Create organization (Super Admin only)
export const createOrganization = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { name, slug, plan = 'free', billingEmail } = req.body;

    if (!name || !slug) {
      res.status(400).json({ error: 'Name and slug are required' });
      return;
    }

    // Check if slug already exists
    const existing = await prisma.organization.findUnique({
      where: { slug },
    });

    if (existing) {
      res.status(400).json({ error: 'Organization slug already exists' });
      return;
    }

    const planLimits = getPlanLimits(plan);

    // Get plan's default approval type if plan exists
    let defaultApprovalType = '360'; // Default fallback
    let planFeatures: string[] = [];
    if (plan) {
      const subscriptionPlan = await prisma.subscriptionPlan.findUnique({
        where: { slug: plan },
        select: { defaultApprovalType: true, features: true },
      });
      
      if (subscriptionPlan?.defaultApprovalType) {
        defaultApprovalType = subscriptionPlan.defaultApprovalType;
      }
      if (subscriptionPlan?.features) {
        planFeatures = subscriptionPlan.features;
      }
    }

    const organization = await prisma.organization.create({
      data: {
        name,
        slug,
        plan,
        status: 'active',
        maxUsers: planLimits.maxUsers,
        maxProjects: planLimits.maxProjects,
        maxStorageGB: planLimits.maxStorageGB,
        defaultApprovalType,
        billingEmail,
      },
    });

    // Create default subscription
    await prisma.subscription.create({
      data: {
        organizationId: organization.id,
        plan,
        status: 'active',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    // Create feature flags based on plan features
    // If plan has features defined, use those; otherwise use defaults
    const defaultFeatures = [
      'tasks',
      'documents',
      'my_tasks',
      'waiting_on',
      'resubmission',
    ];

    // Always include approval_bucket in the list, but only enable if in plan features
    const allPossibleFeatures = [
      'tasks',
      'documents',
      'my_tasks',
      'approval_bucket',
      'waiting_on',
      'resubmission',
    ];

    const featuresToEnable = planFeatures.length > 0 ? planFeatures : defaultFeatures;

    await Promise.all(
      allPossibleFeatures.map((featureKey) =>
        prisma.organizationFeature.create({
          data: {
            organizationId: organization.id,
            featureKey,
            enabled: featuresToEnable.includes(featureKey),
          },
        })
      )
    );

    res.status(201).json(organization);
  } catch (error: any) {
    console.error('Create organization error:', error);
    res.status(500).json({ error: 'Failed to create organization' });
  }
};

// Update organization (Super Admin only)
export const updateOrganization = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;
    const { name, slug, plan, status, maxUsers, maxProjects, maxStorageGB, defaultApprovalType, billingEmail } = req.body;

    const organization = await prisma.organization.findUnique({
      where: { id },
    });

    if (!organization) {
      res.status(404).json({ error: 'Organization not found' });
      return;
    }

    const updateData: any = {};

    if (name) updateData.name = name;
    if (slug) updateData.slug = slug;
    if (status) updateData.status = status;
    if (billingEmail !== undefined) updateData.billingEmail = billingEmail;

    // If plan is provided, update limits from plan
    if (plan) {
      const planLimits = getPlanLimits(plan);
      updateData.plan = plan;
      updateData.maxUsers = planLimits.maxUsers;
      updateData.maxProjects = planLimits.maxProjects;
      updateData.maxStorageGB = planLimits.maxStorageGB;
    } else {
      // Allow custom limits if plan not specified
      if (maxUsers !== undefined) updateData.maxUsers = maxUsers;
      if (maxProjects !== undefined) updateData.maxProjects = maxProjects;
      if (maxStorageGB !== undefined) updateData.maxStorageGB = maxStorageGB;
    }
    if (defaultApprovalType !== undefined) updateData.defaultApprovalType = defaultApprovalType;

    const updated = await prisma.organization.update({
      where: { id },
      data: updateData,
    });

    res.json(updated);
  } catch (error: any) {
    console.error('Update organization error:', error);
    res.status(500).json({ error: 'Failed to update organization' });
  }
};

// Suspend organization (Super Admin only)
export const suspendOrganization = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;

    const organization = await prisma.organization.update({
      where: { id },
      data: { status: 'suspended' },
    });

    res.json(organization);
  } catch (error: any) {
    console.error('Suspend organization error:', error);
    res.status(500).json({ error: 'Failed to suspend organization' });
  }
};

// Activate organization (Super Admin only)
export const activateOrganization = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;

    const organization = await prisma.organization.update({
      where: { id },
      data: { status: 'active' },
    });

    res.json(organization);
  } catch (error: any) {
    console.error('Activate organization error:', error);
    res.status(500).json({ error: 'Failed to activate organization' });
  }
};

// Update organization features (Super Admin only)
export const updateOrganizationFeatures = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;
    const { features } = req.body; // Array of { featureKey, enabled }

    if (!Array.isArray(features)) {
      res.status(400).json({ error: 'Features must be an array' });
      return;
    }

    // Update or create features
    await Promise.all(
      features.map((feature: { featureKey: string; enabled: boolean }) =>
        prisma.organizationFeature.upsert({
          where: {
            organizationId_featureKey: {
              organizationId: id,
              featureKey: feature.featureKey,
            },
          },
          update: {
            enabled: feature.enabled,
          },
          create: {
            organizationId: id,
            featureKey: feature.featureKey,
            enabled: feature.enabled,
          },
        })
      )
    );

    const updatedFeatures = await prisma.organizationFeature.findMany({
      where: { organizationId: id },
    });

    res.json({ features: updatedFeatures });
  } catch (error: any) {
    console.error('Update features error:', error);
    res.status(500).json({ error: 'Failed to update features' });
  }
};

