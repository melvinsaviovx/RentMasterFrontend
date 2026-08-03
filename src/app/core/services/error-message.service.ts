import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ProblemDetails } from '../../models/api.models';

@Injectable({ providedIn: 'root' })
export class ErrorMessageService {
  getMessage(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return error instanceof Error && error.message.trim()
        ? error.message
        : 'Something went wrong. Please try again.';
    }

    if (error.status === 0) {
      return 'Rent Master could not be reached. Check your connection and try again.';
    }

    const payload = error.error as ProblemDetails | string | null;
    if (typeof payload === 'string') {
      return payload.trim() || 'Something went wrong. Please try again.';
    }

    if (payload && typeof payload === 'object') {
      if (payload.errors) {
        const validationMessages = Object.values(payload.errors)
          .flat()
          .map(message => message?.trim())
          .filter((message): message is string => Boolean(message));

        if (validationMessages.length > 0) {
          return validationMessages.join(' ');
        }
      }

      if (payload.detail?.trim()) return payload.detail.trim();
      if (payload.title?.trim() && !/^one or more validation errors occurred\.?$/i.test(payload.title.trim())) {
        return payload.title.trim();
      }
    }

    switch (error.status) {
      case 400: return 'Please check the information entered and try again.';
      case 401: return 'Your sign-in has expired. Please sign in again.';
      case 403: return 'You do not have permission to complete this action.';
      case 404: return 'The requested information could not be found.';
      case 409: return 'This information changed or already exists. Refresh the page and try again.';
      case 413: return 'The selected file is too large.';
      case 429: return 'Too many attempts were made. Wait a moment and try again.';
      default:
        return error.status >= 500
          ? 'Rent Master could not complete this action. Please try again shortly.'
          : 'Something went wrong. Please try again.';
    }
  }
}
