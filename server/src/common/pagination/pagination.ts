const paginate = async ({
  page = 1,
  limit = 10,
  model,
  filter = {},
  sort = {},
}: any) => {
  let p = parseInt(String(page), 10);
  let l = parseInt(String(limit), 10);

  if (isNaN(p) || p < 1) p = parseInt(process.env.PAGE || "1", 10) || 1;
  if (isNaN(l) || l < 1) l = parseInt(process.env.LIMIT || "10", 10) || 10;

  const skip = (p - 1) * l;
  const total = await model.countDocuments(filter);
  const data = await model.find(filter).sort(sort).skip(skip).limit(l).lean();
  return { data, page: p, limit: l, total };
};

export default paginate;
