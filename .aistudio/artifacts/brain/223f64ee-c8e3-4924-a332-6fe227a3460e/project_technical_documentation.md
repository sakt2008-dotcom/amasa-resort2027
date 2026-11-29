# توثيق تقني شامل للنظام (System Technical Documentation)

هذا التوثيق يغطي هيكلية النظام الحالي، توزيع الأدوار، والمكونات الرئيسية للتطبيق.

---

## 1. نظرة عامة على الهندسة المعمارية (System Architecture)

- **نوع التطبيق:** React SPA (Single Page Application).
- **إطار العمل:** Vite مع TypeScript.
- **الخلفية (Backend):** Firebase (Firestore للبيانات، Authentication للمستخدمين، Storage للملفات).
- **التصميم (Styling):** Tailwind CSS.
- **إدارة الحالة (State Management):** `AppContext` (لإدارة بيانات المستخدم، العقارات، والحجوزات عالمياً).

---

## 2. هيكلية المجلدات (Project Structure)

- `/src/components`: المكونات التفاعلية (واجهات المستخدم، النماذج، الجداول).
- `/src/context`: سياق التطبيق (`AppContext.tsx`) لإدارة الحالة العامة.
- `/src/services`: الاتصال بـ Firebase (Firestore/Auth).
- `/src/types.ts`: تعريفات الأنواع (TypeScript Interfaces).
- `/src/constants`: الثوابت (مثل الأدوار، إعدادات النظام).

---

## 3. توزيع الأدوار والصلاحيات (RBAC)

يتم التحكم في الوصول بناءً على الدور المخزن في ملف تعريف المستخدم في Firestore:

1. **Admin (المدير):** صلاحيات كاملة (إدارة المستخدمين، العقارات، التقارير).
2. **Marketer (المسوق):** عرض وإدارة العقارات والحجوزات.
3. **Guard (الحارس):**
   - **الصلاحيات:** عرض أزرار دخول/خروج، تأكيد القدوم، استلام تأمين كاش.
   - **القيود:** لا يمكنه رؤية عقارات أخرى (مقيد باستراحته فقط).
   - **السلوك عند عدم وجود استراحة:** إظهار تنبيه بانتظار تعيين استراحة وحجب كافة البيانات.

---

## 4. المسار الوظيفي (Functional Flow)

### أ. الدخول (Authentication)
- يستخدم Firebase Auth لتسجيل الدخول.
- عند النجاح، يتم جلب بيانات المستخدم وتحديد صلاحياته، ثم توجيهه إلى الواجهة المناسبة.

### ب. لوحة التحكم (Dashboard)
- **المدير/المسوق:** رؤية شاملة.
- **الحارس:** عرض قائمة النزلاء لاستراحته الحالية فقط.

### ج. تفاصيل العقار والحجوزات (Bookings & Properties)
- يتم إدارة الحجوزات عبر Firestore.
- يتم ربط الفيديوهات والملفات (Drive) بالعقار عبر حقول خاصة في مستند العقار.

### د. المزيد (More)
- إعدادات الحساب، تسجيل الخروج، والإعدادات الخاصة بكل دور.

---

## 5. أمثلة برمجية (Code Patterns)

### إدارة الحالة (Context Example)
```typescript
// /src/context/AppContext.tsx
export const AppProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  // ... منطق إدارة الحالة
  return <AppContext.Provider value={{...}}>{children}</AppContext.Provider>;
};
```

### حماية المسارات (Protected Route Pattern)
```typescript
// يتم استخدام المكون للتحقق من الصلاحيات قبل عرض الصفحة
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user } = useAppContext();
  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to="/login" />;
  }
  return children;
};
```

---

## 6. ملاحظات إضافية
- التطبيق يعتمد بالكامل على Firebase، مما يعني أن معظم التعاملات تتم عبر `services/` التي تستخدم Firebase SDK بشكل مباشر.
- التعديلات المستقبلية (مثل رفع الفيديو) تتبع نفس نمط التعامل مع Firebase Storage و Firestore.
