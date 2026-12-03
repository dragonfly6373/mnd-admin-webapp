import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { DataTable, DateText, EmptyState, FilterBar, Pagination, Select, StatusBadge, TextInput, useUrlFilters } from '@common/components/ui';
import { IdeaDrawer } from '../components/IdeaDrawer.jsx';
import { IdeasNotice } from '../components/IdeasNotice.jsx';
import { SurveyScopeGate } from '../components/SurveyScopeGate.jsx';
import { useCanManageIdeas, useIdeas } from '../hooks/useIdeas.js';
import { IDEAS_OFF, IDEA_STATUS, SORT_OPTIONS, STATUS_OPTIONS, VISIBILITY, VISIBILITY_OPTIONS } from '../utils/idea-copy.js';
import { isPlatformScope } from '../utils/scope.js';

const LIMIT = 20;
const ANY = { value: '', label: 'Any' };
const CODE = /^[a-z0-9_]{1,40}$/;

function IdeaTable({ scope }) {
  const { filters, setFilters, reset, isDefault } = useUrlFilters({ page: '0', status: '', visibility: '', category: '', sort: 'newest' });
  const page = Number(filters.page) || 0;
  // A category typed halfway is not a valid code, and the backend refuses it with a 400: wait until it is one.
  const category = CODE.test(filters.category) ? filters.category : '';
  const ideas = useIdeas(scope, { page, limit: LIMIT, status: filters.status, visibility: filters.visibility, category, sort: filters.sort });
  const [openId, setOpenId] = useState(null);
  const rows = ideas.data?.rows ?? [];
  const open = rows.find((idea) => idea.id === openId);
  const off = ideas.error?.kind === 'not-found';
  const active = [
    filters.status && { key: 'status', label: `Status: ${IDEA_STATUS[filters.status]?.label ?? filters.status}`, onRemove: () => setFilters({ status: '' }) },
    filters.visibility && { key: 'visibility', label: `Visibility: ${VISIBILITY[filters.visibility] ?? filters.visibility}`, onRemove: () => setFilters({ visibility: '' }) },
    filters.category && { key: 'category', label: `Category: ${filters.category}`, onRemove: () => setFilters({ category: '' }) },
  ].filter(Boolean);
  return (
    <div className="stack">
      <p className="text-muted">
        Ideas that {isPlatformScope(scope) ? 'customers and store staff sent to the platform' : 'your customers sent to this store'}. Open one to change its status, make it public or reply.
        {!isPlatformScope(scope) && <> <Link to="/feedback/ideas/categories">Edit the categories</Link> people choose from.</>}
      </p>
      {off ? (
        <EmptyState title="The idea box is not available">
          <p className="text-muted">{IDEAS_OFF}</p>
        </EmptyState>
      ) : (
        <>
          <FilterBar label="Idea filters" active={active} onClearAll={isDefault ? undefined : reset}>
            <Select label="Status" options={[ANY, ...STATUS_OPTIONS]} value={filters.status} onChange={(e) => setFilters({ status: e.target.value })} />
            <Select label="Visibility" options={[ANY, ...VISIBILITY_OPTIONS]} value={filters.visibility} onChange={(e) => setFilters({ visibility: e.target.value })} />
            <TextInput label="Category code" value={filters.category} onChange={(e) => setFilters({ category: e.target.value.trim().toLowerCase() }, { replace: true })} />
            <Select label="Sort" options={SORT_OPTIONS} value={filters.sort} onChange={(e) => setFilters({ sort: e.target.value })} />
          </FilterBar>
          <DataTable
            caption="Ideas"
            columns={[
              { id: 'title', header: 'Idea', rowHeader: true, cell: (i) => i.title },
              { id: 'status', header: 'Status', cell: (i) => <StatusBadge status={i.status} map={IDEA_STATUS} /> },
              { id: 'visibility', header: 'Visibility', cell: (i) => VISIBILITY[i.visibility] ?? i.visibility },
              { id: 'category', header: 'Category', cell: (i) => i.category },
              { id: 'votes', header: 'Votes', align: 'end', cell: (i) => i.voteCount },
              { id: 'replied', header: 'Reply', cell: (i) => (i.reply ? <DateText value={i.repliedAt} /> : <span className="text-muted">None</span>) },
              { id: 'created', header: 'Sent', cell: (i) => <DateText value={i.createdAt} /> },
            ]}
            rows={rows}
            getRowLabel={(i) => `idea ${i.title}`}
            loading={ideas.isFetching}
            error={ideas.error}
            onRetry={() => ideas.refetch()}
            rowActions={(i) => [{ id: 'review', label: 'Review idea', icon: 'message-reply-text-outline', onSelect: () => setOpenId(i.id) }]}
            empty={
              <EmptyState title={isDefault ? 'No ideas yet' : 'No ideas match'}>
                <p className="text-muted">{isDefault ? 'Ideas appear here once people send them.' : 'Clear a filter to see more.'}</p>
              </EmptyState>
            }
          />
          {ideas.data && ideas.data.total > 0 && <Pagination label="Idea pages" page={page} limit={LIMIT} total={ideas.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
        </>
      )}
      {open && <IdeaDrawer key={`${open.id}:${open.version}`} scope={scope} idea={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function Gate({ scope }) {
  const canManage = useCanManageIdeas();
  return canManage ? <IdeaTable scope={scope} /> : <IdeasNotice />;
}

/** /feedback/ideas and /system/feedback/ideas: the idea queue of the store or the platform (TASK-030, backend E16-T11). */
export function IdeasPage() {
  const { pathname } = useLocation();
  return <SurveyScopeGate key={pathname}>{(scope) => <Gate key={scope} scope={scope} />}</SurveyScopeGate>;
}

export default IdeasPage;
