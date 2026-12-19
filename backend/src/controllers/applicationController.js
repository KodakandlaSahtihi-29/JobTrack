import { AppError } from '../utils/AppError.js';
import {
  APPLICATION_STATUSES,
  SORT_OPTIONS,
  escapeRegex,
  isValidObjectId,
  validateApplicationPayload,
} from '../utils/validation.js';

const buildFilterQuery = ({ search, status }) => {
  const query = {};

  if (status && status.toLowerCase() !== 'all') {
    const normalized = APPLICATION_STATUSES.find(
      (item) => item.toLowerCase() === status.trim().toLowerCase()
    );
    if (!normalized) {
      throw new AppError(
        400,
        `Invalid status filter. Allowed values: All, ${APPLICATION_STATUSES.join(', ')}.`
      );
    }
    query.status = normalized;
  }

  if (typeof search === 'string' && search.trim()) {
    const safePattern = escapeRegex(search.trim());
    const regex = new RegExp(safePattern, 'i');
    query.$or = [{ company: regex }, { role: regex }];
  }

  return query;
};

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

const parsePositiveInt = (raw, fieldName, fallback) => {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return fallback;
  }
  const str = String(raw).trim();
  if (!/^\d+$/.test(str)) {
    throw new AppError(400, `Query parameter "${fieldName}" must be a positive integer.`);
  }
  const parsed = Number.parseInt(str, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new AppError(400, `Query parameter "${fieldName}" must be at least 1.`);
  }
  return parsed;
};

export const createApplicationController = (ApplicationModel) => {
  const getApplications = async (req, res) => {
    const { search = '', status = 'All', sort = 'newest' } = req.query;
    const filter = buildFilterQuery({ search, status });
    const sortSpec = SORT_OPTIONS[sort] || SORT_OPTIONS.newest;

    const page = parsePositiveInt(req.query.page, 'page', DEFAULT_PAGE);
    const requestedLimit = parsePositiveInt(req.query.limit, 'limit', DEFAULT_LIMIT);
    const limit = Math.min(requestedLimit, MAX_LIMIT);
    const skip = (page - 1) * limit;

    const [total, applications] = await Promise.all([
      ApplicationModel.countDocuments(filter),
      ApplicationModel.find(filter).sort(sortSpec).skip(skip).limit(limit).lean(),
    ]);

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    const normalizedData = applications.map((doc) => ({
      ...doc,
      id: doc.id || doc._id?.toString(),
    }));

    res.status(200).json({
      data: normalizedData,
      meta: {
        total,
        page,
        limit,
        totalPages,
        filters: {
          search: typeof search === 'string' ? search.trim() : '',
          status: filter.status || 'All',
          sort: SORT_OPTIONS[sort] ? sort : 'newest',
        },
      },
    });
  };

  const getApplicationStats = async (_req, res) => {
    const grouped = await ApplicationModel.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    const countsByStatus = APPLICATION_STATUSES.reduce((acc, status) => {
      acc[status] = 0;
      return acc;
    }, {});

    for (const row of grouped) {
      if (row && Object.prototype.hasOwnProperty.call(countsByStatus, row._id)) {
        countsByStatus[row._id] = row.count;
      }
    }

    const total = Object.values(countsByStatus).reduce((sum, count) => sum + count, 0);
    const applied = countsByStatus.Applied;
    const interviews = countsByStatus.Interview;
    const offers = countsByStatus.Offer;
    const rejections = countsByStatus.Rejected;

    const percent = (count) => (total === 0 ? 0 : Math.round((count / total) * 1000) / 10);

    const statusDistribution = APPLICATION_STATUSES.map((status) => ({
      status,
      count: countsByStatus[status],
      percentage: percent(countsByStatus[status]),
    }));

    res.status(200).json({
      data: {
        total,
        applied,
        interviews,
        offers,
        rejections,
        interviewRate: percent(interviews + offers),
        offerRate: percent(offers),
        statusDistribution,
      },
    });
  };

  const getApplicationById = async (req, res) => {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError(400, 'Invalid application ID format.');
    }

    const application = await ApplicationModel.findById(id).lean();
    if (!application) {
      throw new AppError(404, 'Application not found.');
    }

    res.status(200).json({
      data: {
        ...application,
        id: application.id || application._id?.toString(),
      },
    });
  };

  const createApplication = async (req, res) => {
    const { errors, sanitized } = validateApplicationPayload(req.body, { partial: false });
    if (Object.keys(errors).length > 0) {
      throw new AppError(400, 'Validation failed.', errors);
    }

    const created = await ApplicationModel.create(sanitized);
    const serialized = typeof created.toJSON === 'function' ? created.toJSON() : created;

    res.status(201).json({
      message: 'Application created successfully.',
      data: {
        ...serialized,
        id: serialized.id || serialized._id?.toString(),
      },
    });
  };

  const updateApplication = async (req, res) => {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError(400, 'Invalid application ID format.');
    }

    const { errors, sanitized } = validateApplicationPayload(req.body, { partial: true });
    if (Object.keys(errors).length > 0) {
      throw new AppError(400, 'Validation failed.', errors);
    }

    const updated = await ApplicationModel.findByIdAndUpdate(
      id,
      { $set: sanitized },
      { returnDocument: 'after', runValidators: true }
    ).lean();

    if (!updated) {
      throw new AppError(404, 'Application not found.');
    }

    res.status(200).json({
      message: 'Application updated successfully.',
      data: {
        ...updated,
        id: updated.id || updated._id?.toString(),
      },
    });
  };

  const deleteApplication = async (req, res) => {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError(400, 'Invalid application ID format.');
    }

    const deleted = await ApplicationModel.findByIdAndDelete(id).lean();
    if (!deleted) {
      throw new AppError(404, 'Application not found.');
    }

    res.status(200).json({
      message: 'Application deleted successfully.',
      data: {
        id: deleted.id || deleted._id?.toString(),
      },
    });
  };

  return {
    getApplications,
    getApplicationStats,
    getApplicationById,
    createApplication,
    updateApplication,
    deleteApplication,
  };
};
