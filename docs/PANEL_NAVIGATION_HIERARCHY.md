# Panel navigation hierarchy

Holy Life Admin, Super Admin and member dashboard now use the same compact school-management-style navigation model.

## Rules

1. The sidebar shows only main sections and direct subsections.
2. Only one main section stays expanded at a time.
3. Opening another main section collapses the previous section automatically.
4. A subsection that owns child pages opens its primary/first child page.
5. Sibling child pages are rendered as contextual tabs above the workspace content, not as third-level sidebar rows.
6. When the current route belongs to a section, that main section expands automatically after navigation or refresh.
7. Existing URLs, RBAC filtering, navigation visibility settings and server-side authorization remain unchanged.

This keeps deep operational modules such as Doctors, Appointment management, Product management, Orders, Courses, Enrollments and Super Admin administration usable without an excessively long sidebar.
