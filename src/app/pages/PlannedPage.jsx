import { Card } from '@common/components/ui/Card.jsx';

/** Stand-in for a feature page that a later task (TASK-007…013) builds. The shell renders its title. */
export function PlannedPage() {
  return (
    <Card>
      <p className="text-muted">This page is planned and not built yet.</p>
    </Card>
  );
}

export default PlannedPage;
