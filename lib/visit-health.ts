export function visitAllergyLabel(allergies?: string[] | null): string {
  if (allergies == null) return "Chưa ghi nhận theo lượt khám";
  return allergies.length ? allergies.join(", ") : "Không có dị ứng đã biết tại thời điểm ghi nhận";
}
