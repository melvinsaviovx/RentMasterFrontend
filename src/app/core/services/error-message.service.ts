import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ProblemDetails } from '../../models/api.models';

@Injectable({ providedIn: 'root' })
export class ErrorMessageService {
  getMessage(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
    }

    if (error.status === 0) {
      return 'Cannot reach the Rent Master API. Check that the backend is running and the proxy target is correct.';
    }

    const payload = error.error as ProblemDetails | string | null;
    if (typeof payload === 'string') {
      return payload.trim() || `Request failed with status ${error.status}.`;
    }

    const problem = payload;
    if (problem?.errors) {
      const validationMessages = Object.values(problem.errors).flat();
      if (validationMessages.length > 0) {
        return validationMessages.join(' ');
      }
    }

    return problem?.detail || problem?.title || `Request failed with status ${error.status}.`;
  }
}
