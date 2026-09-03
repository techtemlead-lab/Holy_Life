BEGIN;

DELETE FROM "MessagingCampaign" WHERE "id" LIKE 'uat37-%';
DELETE FROM "MessagingTemplate" WHERE "id" LIKE 'uat37-%';
DELETE FROM "SupportMessage" WHERE "id" LIKE 'uat37-%';
DELETE FROM "SupportTicket" WHERE "id" LIKE 'uat37-%';
DELETE FROM "SavedItem" WHERE "id" LIKE 'uat37-%';
DELETE FROM "DashboardNotification" WHERE "id" LIKE 'uat37-%';

DELETE FROM "CourseReview" WHERE "id" LIKE 'uat37-%';
DELETE FROM "CourseCertificate" WHERE "id" LIKE 'uat37-%';
DELETE FROM "QuizAnswer" WHERE "id" LIKE 'uat37-%';
DELETE FROM "QuizAttempt" WHERE "id" LIKE 'uat37-%';
DELETE FROM "LessonProgress" WHERE "id" LIKE 'uat37-%';
DELETE FROM "CourseEnrollment" WHERE "id" LIKE 'uat37-%';
DELETE FROM "QuizOption" WHERE "id" LIKE 'uat37-%';
DELETE FROM "QuizQuestion" WHERE "id" LIKE 'uat37-%';
DELETE FROM "Quiz" WHERE "id" LIKE 'uat37-%';
DELETE FROM "CourseLesson" WHERE "id" LIKE 'uat37-%';
DELETE FROM "CourseModule" WHERE "id" LIKE 'uat37-%';
DELETE FROM "Course" WHERE "id" LIKE 'uat37-%';
DELETE FROM "InstructorProfile" WHERE "id" LIKE 'uat37-%';
DELETE FROM "CourseCategory" WHERE "id" LIKE 'uat37-%';

DELETE FROM "WellnessCheckIn" WHERE "id" LIKE 'uat37-%';
DELETE FROM "WellnessEnrollment" WHERE "id" LIKE 'uat37-%';
DELETE FROM "WellnessMilestone" WHERE "id" LIKE 'uat37-%';
DELETE FROM "WellnessProgram" WHERE "id" LIKE 'uat37-%';

DELETE FROM "RefundRequest" WHERE "id" LIKE 'uat37-%';
DELETE FROM "ProductReview" WHERE "id" LIKE 'uat37-%';
DELETE FROM "PaymentTransaction" WHERE "id" LIKE 'uat37-%';
DELETE FROM "PaymentAccount" WHERE "id" LIKE 'uat37-%';
DELETE FROM "CouponRedemption" WHERE "id" LIKE 'uat37-%';
DELETE FROM "OrderStatusHistory" WHERE "id" LIKE 'uat37-%';
DELETE FROM "CommerceOrderItem" WHERE "id" LIKE 'uat37-%';
DELETE FROM "CommerceOrder" WHERE "id" LIKE 'uat37-%';
DELETE FROM "StockMovement" WHERE "id" LIKE 'uat37-%';
DELETE FROM "ProductVariant" WHERE "id" LIKE 'uat37-%';
DELETE FROM "ProductImage" WHERE "id" LIKE 'uat37-%';
DELETE FROM "Product" WHERE "id" LIKE 'uat37-%';
DELETE FROM "ProductBrand" WHERE "id" LIKE 'uat37-%';
DELETE FROM "ProductCategory" WHERE "id" LIKE 'uat37-%';
DELETE FROM "Coupon" WHERE "id" LIKE 'uat37-%';
DELETE FROM "ShippingMethod" WHERE "id" LIKE 'uat37-%';

DELETE FROM "PrescriptionItem" WHERE "id" LIKE 'uat37-%';
DELETE FROM "Prescription" WHERE "id" LIKE 'uat37-%';
DELETE FROM "PatientVital" WHERE "id" LIKE 'uat37-%';
DELETE FROM "ClinicalEncounter" WHERE "id" LIKE 'uat37-%';
DELETE FROM "Appointment" WHERE "id" LIKE 'uat37-%';
DELETE FROM "DoctorSchedule" WHERE "id" LIKE 'uat37-%';
DELETE FROM "DoctorProfileImage" WHERE "id" LIKE 'uat37-%';
DELETE FROM "DoctorProfile" WHERE "id" LIKE 'uat37-%';
DELETE FROM "MedicalDepartment" WHERE "id" LIKE 'uat37-%';

DELETE FROM "BlogPostTag" WHERE "postId" LIKE 'uat37-%' OR "tagId" LIKE 'uat37-%';
DELETE FROM "BlogPost" WHERE "id" LIKE 'uat37-%';
DELETE FROM "BlogTag" WHERE "id" LIKE 'uat37-%';
DELETE FROM "BlogCategory" WHERE "id" LIKE 'uat37-%';
DELETE FROM "WebsiteMedia" WHERE "id" LIKE 'uat37-%';

DELETE FROM "PatientClinicalProfile" WHERE "id" LIKE 'uat37-%';
DELETE FROM "CommerceAddress" WHERE "id" LIKE 'uat37-%';
DELETE FROM "PatientProfile" WHERE "id" LIKE 'uat37-%';
DELETE FROM "UserRole" WHERE "userId" LIKE 'uat37-%';
DELETE FROM "User" WHERE "id" LIKE 'uat37-%';
DELETE FROM "StoredMediaAsset" WHERE "id" LIKE 'uat37-%';
DELETE FROM "SystemSetting" WHERE "key" = 'v11.37.production-like-dataset';

COMMIT;
