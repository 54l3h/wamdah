const purchaseConfirmationTemplate = ({ name, credits }: { name: string; credits: number }) => `
<!DOCTYPE html>
<html><body><p>Hi ${name}, your purchase of ${credits} credits was successful.</p></body></html>
`;
export default purchaseConfirmationTemplate;
