import ScrollShadow from "../ui/ScrollShadowRegion";
import "./sidebar-scroll.css";

export default function SidebarScroll({children,className=""}){
 return <ScrollShadow className={`sidebar-scroll ${className}`} size={32} hideScrollBar tabIndex={0} role="region" aria-label="Scrollable sidebar navigation">{children}</ScrollShadow>;
}
