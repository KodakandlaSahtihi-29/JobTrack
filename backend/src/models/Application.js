import mongoose from 'mongoose';
import { APPLICATION_STATUSES, isValidHttpUrl } from '../utils/validation.js';

const applicationSchema = new mongoose.Schema(
  {
    company: {
      type: String,
      required: [true, 'Company name is required.'],
      trim: true,
      maxlength: [120, 'Company name must be 120 characters or fewer.'],
    },
    role: {
      type: String,
      required: [true, 'Role title is required.'],
      trim: true,
      maxlength: [120, 'Role title must be 120 characters or fewer.'],
    },
    status: {
      type: String,
      enum: {
        values: APPLICATION_STATUSES,
        message: `Status must be one of: ${APPLICATION_STATUSES.join(', ')}.`,
      },
      default: 'Applied',
      index: true,
    },
    applicationDate: {
      type: Date,
      required: [true, 'Application date is required.'],
      default: Date.now,
      index: true,
    },
    jobUrl: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Job URL must be 500 characters or fewer.'],
      validate: {
        validator: isValidHttpUrl,
        message: 'Job URL must start with http:// or https://.',
      },
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [2000, 'Notes must be 2000 characters or fewer.'],
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

applicationSchema.index({ company: 1, role: 1 });
applicationSchema.index({ status: 1, applicationDate: -1 });

export const Application =
  mongoose.models.Application || mongoose.model('Application', applicationSchema);
