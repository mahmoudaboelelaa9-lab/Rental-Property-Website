import React from "react";
import { Link } from "react-router-dom";
import type { PropertySearchItem } from "../../../types/dtos/PropertySearchDtos";
import { formatCurrency } from "../../../utils/Formatter";
import styles from "../BrowsePropertiesPage.module.css";

interface PropertyCardsGridProps {
  items: readonly PropertySearchItem[];
}

export const PropertyCardsGrid: React.FC<PropertyCardsGridProps> = ({ items }) => {
  return (
    <div className={styles.grid}>
      {items.map((p) => (
        <article key={p.propertyId} className={styles.propertyCard}>
          <div className={styles.cardTop}>
            <span className="district-tag">{p.district}</span>
            <span className="rating-pill">
              ★ {p.avgRating.toFixed(1)} ({p.reviewCount})
            </span>
          </div>

          <h3 className={styles.cardTitle}>{p.address}</h3>

          <div className={styles.price}>
            {formatCurrency(p.price)} <span>/ month</span>
          </div>

          <p className={styles.specs}>
            {p.roomsCount} Rooms · {p.bathroomsCount} Baths · {p.size} m²
          </p>

          <p className={styles.landlordLine}>
            Landlord: <strong>{p.landlordName}</strong>
          </p>

          {p.amenities.length > 0 && (
            <div className="amenity-pills">
              {p.amenities.slice(0, 4).map((a) => (
                <span key={a.amenityId} className="amenity-pill">
                  {a.name}
                </span>
              ))}
              {p.amenities.length > 4 && (
                <span className="amenity-pill">+{p.amenities.length - 4} more</span>
              )}
            </div>
          )}

          <div className={styles.cardFooter}>
            <Link
              to={`/properties/${p.propertyId}`}
              className="btn btn-primary full-width"
              style={{ display: "block", textAlign: "center" }}
            >
              View Details
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
};
