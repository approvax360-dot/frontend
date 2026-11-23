import { Link } from 'react-router-dom';
import { detailPage } from '../../components/detail/styles';
import ExecutionActivityPanel from '../../components/momentum/ExecutionActivityPanel';

export default function MomentumBoard() {
  return (
    <div className={`min-h-screen ${detailPage.bgMuted}`}>
      <div className={`${detailPage.container} py-8`}>
        <div className="mb-2 text-sm text-slate-500">
          <Link to="/admin/panel" className="hover:text-slate-800 dark:hover:text-slate-200">
            Admin
          </Link>
          <span className="mx-2">/</span>
          <span>Momentum OS</span>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className={detailPage.title}>Momentum OS™</h1>
            <p className={`mt-1 ${detailPage.subtitle}`}>
              Score card — team execution activity and points for the selected period.
            </p>
          </div>
          <Link to="/admin/momentum/settings" className={detailPage.btnSecondary}>
            Scoring settings
          </Link>
        </div>

        <div className="mt-8">
          <ExecutionActivityPanel
            defaultScope="org"
            allowOrgScope
            title="Team execution activity"
            subtitle="Observable work counts and every positive or negative point for the selected period. Click a person to drill in."
          />
        </div>
      </div>
    </div>
  );
}
