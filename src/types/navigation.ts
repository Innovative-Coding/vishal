export interface NavItem {
  label: string;
  href: string;
  isExternal?: boolean;
  roles?: Array<"user" | "owner" | "admin">;
}
