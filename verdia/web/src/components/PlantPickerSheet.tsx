import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Sheet } from "./Sheet";
import { PhotoImg } from "./PhotoImg";
import { useLiveQuery } from "../hooks/useLiveQuery";
import { listPlants } from "../db/repos/plants";

/** Bottom sheet that lists the user's plants and returns the picked id. */
export function PlantPickerSheet({
  open,
  title,
  onClose,
  onPick,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onPick: (plantId: string) => void;
}) {
  const { t } = useTranslation();
  const plants = useLiveQuery(() => listPlants(), []);
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {plants.data && plants.data.length === 0 ? (
        <div className="stack">
          <p className="muted">{t("scan.picker.empty")}</p>
          <Link to="/plant/new" className="btn" onClick={onClose}>
            {t("today.addManually")}
          </Link>
        </div>
      ) : (
        <ul className="menu-list" style={{ maxHeight: "50dvh", overflowY: "auto" }}>
          {(plants.data ?? []).map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onPick(p.id)}>
                <span className="picker-thumb">
                  <PhotoImg photoId={p.coverPhotoId} alt="" size={20} />
                </span>
                <span className="grow" style={{ textAlign: "left" }}>
                  <strong>{p.nickname}</strong>
                  <span className="small muted italic" style={{ display: "block" }}>{p.scientificName ?? p.commonName}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
