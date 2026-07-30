# Initial ERD

```mermaid
erDiagram
  USER ||--o{ USER_ROLE : receives
  ROLE ||--o{ USER_ROLE : assigned
  ROLE ||--o{ ROLE_PERMISSION : contains
  PERMISSION ||--o{ ROLE_PERMISSION : granted
  USER ||--o{ AUDIT_LOG : creates
  NAVIGATION_ITEM ||--o{ NAVIGATION_ITEM : contains

  USER {
    string id PK
    string email UK
    string phone UK
    string name
    string status
    boolean isSuperAdmin
  }

  ROLE {
    string id PK
    string code UK
    string name
    boolean isSystem
    boolean isMasterAdmin
  }

  PERMISSION {
    string id PK
    string key UK
    string department
    string module
    string resource
    string action
  }

  ROLE_PERMISSION {
    string roleId FK
    string permissionId FK
    boolean allowed
    json constraints
  }

  NAVIGATION_ITEM {
    string id PK
    string parentId FK
    string surface
    string key UK
    string title
    string href
    int depth
    boolean isVisible
  }

  SITE_SECTION {
    string id PK
    string key UK
    string page
    boolean isEnabled
    int position
    json content
  }

  SYSTEM_SETTING {
    string id PK
    string key UK
    json value
    boolean isSecret
  }

  AUDIT_LOG {
    string id PK
    string actorId FK
    string action
    string targetType
    string targetId
    json metadata
  }
```

Business models for appointments, patients, prescriptions, products, orders, courses, and enrollments will be added in their implementation phases after workflow validation.
