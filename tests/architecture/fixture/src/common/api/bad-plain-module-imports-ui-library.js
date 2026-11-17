// ADR-001 violation inside a plain transport module (its own no-restricted-imports block must keep the ban).
import { Dialog } from '@headlessui/react';
export const D = Dialog;
