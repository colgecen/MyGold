import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Compass } from "lucide-react";
import { EmptyState } from "@/components/states";

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="card mt-10">
      <p className="pt-8 text-center text-xs font-semibold uppercase tracking-[0.3em] text-muted">
        404
      </p>
      <EmptyState
        title={t("common.notFoundTitle")}
        description={t("common.notFoundBody")}
        icon={<Compass size={20} aria-hidden="true" />}
        action={
          <Link to="/" className="btn btn-primary text-xs">
            {t("nav.market")}
          </Link>
        }
      />
    </div>
  );
}
