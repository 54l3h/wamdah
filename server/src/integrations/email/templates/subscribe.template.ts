const subscribeTemplate = ({ email }: { email: string }) => `
<!DOCTYPE html>
<html><body><p>${email} subscribed to the newsletter.</p></body></html>
`;
export default subscribeTemplate;
