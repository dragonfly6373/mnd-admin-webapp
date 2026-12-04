import { describe, expect, it } from 'vitest';
import { ApiRequestError, ErrorKind } from '@common/api/api-error.js';
import { canScanWithCamera, cleanToken, describeCheckInFailure, describeTicketFailure, ticketReason } from './ticket.js';

const err = (kind, status, reason) => new ApiRequestError({ kind, status, errors: [{ code: 'X', message: 'm', ...(reason ? { reason } : {}) }] });

describe('ticket helpers (TASK-055)', () => {
  it('trims the token and nothing else', () => {
    expect(cleanToken('  tk_abc-_9 \n')).toBe('tk_abc-_9');
    expect(cleanToken(null)).toBe('');
  });

  it('reads the backend reason and words each refusal', () => {
    expect(ticketReason(err(ErrorKind.NOT_FOUND, 404, 'ticketNotFound'))).toBe('ticketNotFound');
    expect(describeTicketFailure(err(ErrorKind.NOT_FOUND, 404, 'ticketNotFound'))).toMatch(/Ticket not found/);
    expect(describeTicketFailure(err(ErrorKind.CONFLICT, 409, 'ticketExpired'))).toMatch(/expired/);
    expect(describeTicketFailure(err(ErrorKind.FORBIDDEN, 403))).toMatch(/booking read permission/);
    expect(describeTicketFailure(err(ErrorKind.VALIDATION, 400))).toMatch(/128/);
  });

  it('words a refused check-in by status', () => {
    expect(describeCheckInFailure(err(ErrorKind.FORBIDDEN, 403))).toMatch(/booking manage/);
    expect(describeCheckInFailure(err(ErrorKind.CONFLICT, 409))).toMatch(/time window/);
  });

  it('offers the camera only with BarcodeDetector and getUserMedia', () => {
    expect(canScanWithCamera({})).toBe(false);
    expect(canScanWithCamera({ BarcodeDetector: function BarcodeDetector() {} })).toBe(false);
    expect(canScanWithCamera({ BarcodeDetector: function BarcodeDetector() {}, navigator: { mediaDevices: { getUserMedia() {} } } })).toBe(true);
  });
});
