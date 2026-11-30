import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { EmptyState, ErrorState, SkeletonList } from "../../components/States";
import { PhotoImg } from "../../components/PhotoImg";
import { Icon } from "../../components/Icon";
import { Sheet } from "../../components/Sheet";
import { useLiveQuery } from "../../hooks/useLiveQuery";
import { deleteWishlist, listWishlist, putWishlist } from "../../db/repos/wishlist";
import { addToWishlist } from "../../domain/wishlistService";
import type { WishlistItem } from "../../domain/types";
import { useToast } from "../../state/ToastContext";

const PRIORITIES: Array<WishlistItem["priority"]> = ["low", "medium", "high"];

/** SPEC 2.3 /wishlist. */
export default function Wishlist() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const items = useLiveQuery(() => listWishlist(), []);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [priority, setPriority] = useState<WishlistItem["priority"]>("medium");
  const [nameErr, setNameErr] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setNameErr(true);
      document.getElementById("w-name")?.focus();
      return;
    }
    const { added } = await addToWishlist({ commonName: name, scientificName: null, source: "manual", note: note.trim(), priority });
    setAdding(false);
    setName("");
    setNote("");
    setNameErr(false);
    toast(added ? t("wishlist.added", { name: name.trim() }) : t("wishlist.exists", { name: name.trim() }));
  };

  const remove = async (w: WishlistItem) => {
    await deleteWishlist(w.id);
    toast(t("wishlist.removed", { name: w.commonName }), { label: t("wishlist.undo"), run: () => void putWishlist(w) });
  };

  const gotIt = (w: WishlistItem) => {
    const q = new URLSearchParams({ species: w.commonName, from: "wishlist", wishlistId: w.id });
    navigate(`/plant/new?${q.toString()}`);
  };

  return (
    <>
      <TopBar
        title={t("profile.wishlist")}
        back
        actions={
          <button type="button" className="icon-btn" onClick={() => setAdding(true)} aria-label={t("wishlist.add")}>
            <Icon name="plus" />
          </button>
        }
      />
      <div className="page stack">
        {items.loading && !items.data ? (
          <SkeletonList rows={3} h={92} />
        ) : items.error ? (
          <ErrorState onRetry={items.reload} />
        ) : items.data && items.data.length === 0 ? (
          <EmptyState mood="happy" title={t("wishlist.emptyTitle")} text={t("wishlist.emptyText")}>
            <Link to="/search" className="btn"><Icon name="search" size={20} /> {t("wishlist.searchCta")}</Link>
            <button type="button" className="btn btn--secondary" onClick={() => setAdding(true)}>{t("wishlist.add")}</button>
          </EmptyState>
        ) : (
          <ul className="wish">
            {items.data?.map((w) => (
              <li key={w.id} className="card wish__item">
                <div className="wish__main">
                  <span className="wish__photo"><PhotoImg photoId={w.photoId} alt="" fallbackIcon="heart" size={26} /></span>
                  <div className="grow">
                    <strong>{w.commonName}</strong>
                    {w.scientificName && <span className="small muted italic" style={{ display: "block" }}>{w.scientificName}</span>}
                    {w.careProfile && <span className="small muted" style={{ display: "block" }}>{t("wishlist.difficulty", { level: t(`scan.identify.difficulty.${w.careProfile.difficulty}`) })}</span>}
                    {w.note && <span className="small" style={{ display: "block" }}>{w.note}</span>}
                  </div>
                  <button type="button" className="icon-btn" onClick={() => void remove(w)} aria-label={t("wishlist.remove", { name: w.commonName })}>
                    <Icon name="trash" />
                  </button>
                </div>
                <div className="row row--between row--wrap">
                  <label className="small row" style={{ gap: 6 }}>
                    <span className="muted">{t("wishlist.priority")}</span>
                    <select className="input input--sm" value={w.priority} onChange={(e) => void putWishlist({ ...w, priority: e.target.value as WishlistItem["priority"] })} aria-label={t("wishlist.priorityFor", { name: w.commonName })}>
                      {PRIORITIES.map((p) => <option key={p} value={p}>{t(`wishlist.p.${p}`)}</option>)}
                    </select>
                  </label>
                  <button type="button" className="btn btn--sm" onClick={() => gotIt(w)}>
                    <Icon name="check" size={18} /> {t("wishlist.gotIt")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Sheet open={adding} onClose={() => setAdding(false)} title={t("wishlist.add")}>
        <form className="stack" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="w-name">{t("wishlist.name")}</label>
            <input id="w-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} aria-invalid={nameErr} aria-describedby={nameErr ? "w-name-err" : undefined} autoComplete="off" />
            {nameErr && <span id="w-name-err" className="field__error" role="alert">{t("plant.speciesError")}</span>}
          </div>
          <div className="field">
            <label htmlFor="w-note">{t("wishlist.note")}</label>
            <input id="w-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
          </div>
          <div className="field">
            <label htmlFor="w-prio">{t("wishlist.priority")}</label>
            <select id="w-prio" className="input" value={priority} onChange={(e) => setPriority(e.target.value as WishlistItem["priority"])}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{t(`wishlist.p.${p}`)}</option>)}
            </select>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn">{t("common.save")}</button>
            <button type="button" className="btn btn--secondary" onClick={() => setAdding(false)}>{t("common.cancel")}</button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
