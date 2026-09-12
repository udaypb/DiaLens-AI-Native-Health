// A fixed public-data request only. Never accepts patient inputs or arbitrary URLs.
export async function GET() {
 const endpoint="https://ghoapi.azureedge.net/api/NCD_BMI_MEAN?$filter=Dim1%20eq%20'SEX_MLE'%20or%20Dim1%20eq%20'SEX_FMLE'&$orderby=TimeDim%20desc&$top=1000";
 try {
  const response=await fetch(endpoint,{signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'}});
  if(!response.ok)throw Error('WHO unavailable');
  const data=await response.json() as {value?:Record<string,unknown>[]};
  if(!Array.isArray(data.value))throw Error('Unexpected WHO response');
  const value=data.value.filter(row=>typeof row.NumericValue==='number'&&typeof row.SpatialDim==='string').map(row=>({SpatialDim:row.SpatialDim,Dim1:row.Dim1,Dim2:row.Dim2,TimeDim:row.TimeDim,NumericValue:row.NumericValue,Low:row.Low,High:row.High}));
  return Response.json({value},{headers:{'Cache-Control':'public, max-age=86400'}});
 }catch{return Response.json({error:'WHO data temporarily unavailable. Use the dated snapshot.'},{status:502})}
}
