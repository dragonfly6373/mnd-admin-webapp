import { describe, expect, it } from 'vitest';
import { permissionTitle } from './role-copy.js';

describe('permissionTitle', () => {
  it('turns a platform code into a readable title', () => {
    expect(permissionTitle('platform.workflows.operate')).toBe('Workflows: operate');
    expect(permissionTitle('platform.roles.manage')).toBe('Roles: manage');
    expect(permissionTitle('platform.iam.mfa.reset')).toBe('IAM: MFA reset');
    expect(permissionTitle('platform.iam.clients.manage')).toBe('IAM: clients manage');
  });
  it('copes with a code without the platform prefix or a single word', () => {
    expect(permissionTitle('audit')).toBe('Audit');
    expect(permissionTitle('platform.feedback-surveys.manage')).toBe('Feedback surveys: manage');
  });
});
