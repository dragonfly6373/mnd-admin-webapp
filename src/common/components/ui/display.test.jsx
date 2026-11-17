import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { axeViolations } from '../../testing/a11y.js';
import { Alert } from './Alert.jsx';
import { Badge, StatusBadge } from './Badge.jsx';
import { Card } from './Card.jsx';
import { KeyValueList } from './KeyValueList.jsx';
import { MetricCard } from './MetricCard.jsx';
import { Timeline } from './Timeline.jsx';
import { VisuallyHidden } from './VisuallyHidden.jsx';

afterEach(cleanup);

describe('Badge and StatusBadge', () => {
  it('render tone classes with the text carrying the meaning', () => {
    render(<><Badge tone="success">Paid</Badge><Badge tone="nope">Plain</Badge></>);
    expect(screen.getByText('Paid').className).toBe('badge badge--success');
    expect(screen.getByText('Plain').className).toBe('badge');
  });

  it('StatusBadge maps statuses, and shows unknown ones raw instead of hiding them', () => {
    const map = { awaiting_fulfillment: { tone: 'info', label: 'Awaiting fulfillment' } };
    render(<><StatusBadge status="awaiting_fulfillment" map={map} /><StatusBadge status="mystery" map={map} /></>);
    expect(screen.getByText('Awaiting fulfillment').className).toBe('badge badge--info');
    expect(screen.getByText('mystery').className).toBe('badge');
  });
});

describe('Alert', () => {
  it('string body: one paragraph led by the bold title; no live role by default', () => {
    const { container } = render(<Alert tone="warning" title="Low stock.">3 variants need attention.</Alert>);
    const p = container.querySelector('.alert--warning > p');
    expect(p.textContent).toBe('Low stock. 3 variants need attention.');
    expect(p.querySelector('strong').textContent).toBe('Low stock.');
    expect(container.firstChild.getAttribute('role')).toBeNull();
  });

  it('live="assertive" is an alert; live="polite" a status; rich bodies and actions stack', async () => {
    const { container } = render(
      <>
        <Alert tone="danger" live="assertive" title="Save failed" actions={<button type="button">Retry</button>}>
          <ul><li>Name is required</li></ul>
        </Alert>
        <Alert tone="success" live="polite">Saved</Alert>
      </>,
    );
    expect(screen.getByRole('alert').className).toBe('alert alert--danger stack');
    expect(screen.getByRole('status').textContent).toBe('Saved');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('Card', () => {
  it('with a title is a region named by its heading, with actions beside it', async () => {
    const { container } = render(<Card title="Items" level={3} actions={<button type="button">Add item</button>}><p>Body</p></Card>);
    const region = screen.getByRole('region', { name: 'Items' });
    expect(region.querySelector('h3').textContent).toBe('Items');
    expect(region.querySelector('.card-header button')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('without a title it is a plain card section', () => {
    const { container } = render(<Card><p>Body</p></Card>);
    expect(container.firstChild.getAttribute('aria-labelledby')).toBeNull();
  });
});

describe('KeyValueList, MetricCard, Timeline, VisuallyHidden', () => {
  it('KeyValueList keeps dt/dd as direct children of the dl (the grid needs it), with a totals variant', async () => {
    const { container } = render(
      <KeyValueList totals items={[{ term: 'Subtotal', value: '1.150.000 ₫' }, { term: 'Total', value: '1.200.000 ₫' }]} />,
    );
    const dl = container.querySelector('dl');
    expect(dl.className).toBe('key-value key-value--totals');
    expect([...dl.children].map((c) => c.tagName)).toEqual(['DT', 'DD', 'DT', 'DD']);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('MetricCard, Timeline and VisuallyHidden render their shared classes', async () => {
    const { container } = render(
      <>
        <MetricCard label="Orders today" value="5" hint="Sample" badge={<Badge tone="warning">Review</Badge>} />
        <Timeline items={[{ key: 'a', title: 'Captured', meta: '10:16' }]} />
        <p>Total <VisuallyHidden>including VAT</VisuallyHidden></p>
      </>,
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Orders today' }).className).toBe('eyebrow');
    expect(container.querySelector('.metric-value').textContent).toBe('5');
    expect(container.querySelector('ol.timeline li strong').textContent).toBe('Captured');
    expect(screen.getByText('including VAT').className).toBe('visually-hidden');
    expect(await axeViolations(container)).toEqual([]);
  });
});
