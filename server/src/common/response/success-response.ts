const successResponse = ({ res, status, message, data }: { res: any; status: number; message: string; data?: any }) => {
  return res.status(status).json({ success: true, message, data });
};

export default successResponse;
