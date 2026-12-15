import EditOrder from "./EditOrder";
export default function EditOrderPage() {
  const configured = Boolean(
    process.env.LEGACY_ADMIN_TOKEN &&
    /^[a-f0-9]{64}$/i.test(process.env.LEGACY_OPERATOR_SHA256 ?? ""),
  );
  return <EditOrder configured={configured} />;
}
