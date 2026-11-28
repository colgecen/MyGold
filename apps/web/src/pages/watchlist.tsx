import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Star, Trash2 } from "lucide-react";
import {
  ASSET_DEFINITIONS,
  formatAge,
  formatCurrency,
  getAsset,
  type AssetId,
} from "@mygold/shared";
import { PageHeader } from "@/components/page-header";
import { AssetIcon } from "@/components/asset-icon";
import { ChangeIndicator } from "@/components/change-indicator";
import { Sparkline } from "@/components/sparkline";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/states";
import { useMarketStore, effectiveStatus, quoteAgeMs } from "@/stores/market";
import { useSettingsStore } from "@/stores/settings";
import { useToastStore } from "@/stores/toast";
import { useNow } from "@/hooks/use-now";
import { changeOf, decimalsOf, priceOf } from "@/lib/quotes";
import { cn } from "@/lib/utils";

export function WatchlistPage() {
  const { t } = useTranslation();
  const now = useNow(1000);
  const locale = useSettingsStore((state) => state.locale);
  const currency = useSettingsStore((state) => state.currency);
  const watchlist = useSettingsStore((state) => state.watchlist);
  const reorderWatchlist = useSettingsStore((state) => state.reorderWatchlist);
  const removeFromWatchlist = useSettingsStore((state) => state.removeFromWatchlist);
  const addToWatchlist = useSettingsStore((state) => state.addToWatchlist);
  const localStorageEnabled = useSettingsStore((state) => state.localStorageEnabled);
  const quotes = useMarketStore((state) => state.quotes);
  const socket = useMarketStore((state) => state.socket);
  const pushToast = useToastStore((state) => state.push);

  const [pendingAsset, setPendingAsset] = useState<AssetId | "">("");
  const [editing, setEditing] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const available = ASSET_DEFINITIONS.filter((asset) => !watchlist.includes(asset.id));

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = watchlist.indexOf(active.id as AssetId);
    const newIndex = watchlist.indexOf(over.id as AssetId);
    if (oldIndex < 0 || newIndex < 0) return;
    reorderWatchlist(arrayMove(watchlist, oldIndex, newIndex));
  };

  const addSelected = () => {
    if (!pendingAsset) return;
    addToWatchlist(pendingAsset);
    pushToast({ kind: "success", title: t("toasts.addedWatch") });
    setPendingAsset("");
  };

  return (
    <div>
      <PageHeader
        title={t("watchlist.title")}
        subtitle={t("watchlist.subtitle")}
        actions={
          <>
            <div className="flex items-center gap-1.5">
              <select
                aria-label={t("watchlist.add")}
                className="select w-44"
                value={pendingAsset}
                onChange={(event) => setPendingAsset(event.target.value as AssetId | "")}
              >
                <option value="">{t("watchlist.add")}</option>
                {available.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.name[locale]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn text-xs"
                onClick={addSelected}
                disabled={!pendingAsset || available.length === 0}
              >
                <Plus size={14} aria-hidden="true" />
                {t("common.add")}
              </button>
            </div>
            {watchlist.length > 1 ? (
              <button
                type="button"
                className={cn("btn text-xs", editing && "border-accent/50 text-accent")}
                onClick={() => setEditing((value) => !value)}
                aria-pressed={editing}
              >
                {editing ? t("watchlist.done") : t("watchlist.edit")}
              </button>
            ) : null}
          </>
        }
      />

      {!localStorageEnabled ? (
        <p className="mb-4 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-xs text-warning">
          {t("watchlist.noStorage")}
        </p>
      ) : null}

      {watchlist.length === 0 ? (
        <div className="card">
          <EmptyState
            title={t("watchlist.empty")}
            description={t("watchlist.emptyHint")}
            icon={<Star size={20} aria-hidden="true" />}
            action={
              <Link to="/" className="btn btn-primary text-xs">
                {t("nav.market")}
              </Link>
            }
          />
        </div>
      ) : (
        <div className="card overflow-hidden">
          {editing ? (
            <p className="border-b border-line/60 px-4 py-2 text-[11px] text-muted">
              {t("watchlist.dragHint")}
            </p>
          ) : null}
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={watchlist} strategy={verticalListSortingStrategy}>
              <ul className="divide-y divide-line/60">
                {watchlist.map((assetId) => {
                  const asset = getAsset(assetId);
                  const quote = quotes[assetId];
                  const age = quoteAgeMs(quote, now);
                  return (
                    <SortableRow key={assetId} assetId={assetId} editing={editing}>
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <AssetIcon symbol={asset.symbol} category={asset.category} size="sm" />
                        <div className="min-w-0">
                          <Link
                            to={`/asset/${assetId}`}
                            className="block truncate text-sm font-medium text-fg hover:text-accent"
                          >
                            {asset.name[locale]}
                          </Link>
                          <p className="truncate text-[11px] text-muted">{asset.symbol}</p>
                        </div>
                      </div>
                      <div className="hidden w-28 justify-end sm:flex">
                        <Sparkline values={quote?.sparkline ?? []} width={96} height={28} />
                      </div>
                      <div className="w-28 shrink-0 text-right">
                        <p className="num text-sm font-semibold text-fg">
                          {formatCurrency(
                            priceOf(quote, currency),
                            currency,
                            locale,
                            decimalsOf(asset),
                          )}
                        </p>
                        <p className="num text-[10px] text-muted">
                          {Number.isFinite(age) ? formatAge(age, locale) : "—"}
                        </p>
                      </div>
                      <div className="hidden w-24 justify-end sm:flex">
                        <ChangeIndicator
                          pct={changeOf(quote, currency)}
                          locale={locale}
                          size="sm"
                        />
                      </div>
                      <div className="hidden w-24 justify-end md:flex">
                        <StatusBadge
                          status={effectiveStatus(quote, socket, now)}
                          ageMs={age}
                          delaySeconds={quote?.delaySeconds}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          removeFromWatchlist(assetId);
                          pushToast({ kind: "info", title: t("toasts.removedWatch") });
                        }}
                        className="rounded-md p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger"
                        aria-label={t("watchlist.remove")}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </SortableRow>
                  );
                })}
              </ul>
            </SortableContext>
          </DndContext>
        </div>
      )}
    </div>
  );
}

function SortableRow({
  assetId,
  editing,
  children,
}: {
  assetId: AssetId;
  editing: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: assetId, disabled: !editing });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-3 bg-surface px-4 py-3",
        isDragging && "relative z-10 shadow-lg ring-1 ring-accent/40",
      )}
    >
      {editing ? (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          className="cursor-grab touch-none rounded p-1 text-muted hover:text-fg active:cursor-grabbing"
          aria-label={`${t("watchlist.edit")} — ${assetId}`}
        >
          <GripVertical size={16} aria-hidden="true" />
        </button>
      ) : null}
      {children}
    </li>
  );
}
