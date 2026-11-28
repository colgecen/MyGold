import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Compass } from "lucide-react";
import { EmptyState } from "@/components/states";

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="card mt-10">
      <EmptyState
        title={t("common.noData")}
        description={t("market.noResultsHint")}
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
