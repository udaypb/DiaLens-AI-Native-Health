"""Reproducible descriptive NHANES 2017–18 age/sex cohorts. No personal data."""
import pandas as pd, urllib.request, pathlib, concurrent.futures, json, numpy as np
files=['DEMO_J','GHB_J','BIOPRO_J','HDL_J','TCHOL_J','BMX_J']
base='https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/'
def read(name):
 p=pathlib.Path('/tmp')/(name+'.xpt')
 if not p.exists():urllib.request.urlretrieve(base+name+'.xpt',p)
 return name,pd.read_sas(p,format='xport')
data=dict(concurrent.futures.ThreadPoolExecutor(max_workers=4).map(read,files))
for name,df in data.items():print(name,len(df),list(df.columns))
mapping={'hba1c':('GHB_J','LBXGH'),'hdl':('HDL_J','LBDHDD'),'cholesterol':('TCHOL_J','LBXTC'),'creatinine':('BIOPRO_J','LBXSCR'),'alt':('BIOPRO_J','LBXSATSI'),'ast':('BIOPRO_J','LBXSASSI'),'bmi':('BMX_J','BMXBMI')}
out={'source':'CDC NHANES 2017–2018','population':'US civilian noninstitutionalized population','url':'https://wwwn.cdc.gov/nchs/nhanes/','method':'Descriptive MEC survey-weighted empirical quantiles; no complex-survey confidence intervals. Age bands of 10 years, sex as recorded by NHANES. Suppress n < 60. Not clinical targets.','cohorts':[]}
for metric,(file,col) in mapping.items():
 df=data['DEMO_J'][['SEQN','RIDAGEYR','RIAGENDR','WTMEC2YR']].merge(data[file][['SEQN',col]],on='SEQN').dropna()
 for sex in [1,2]:
  for lo,hi in [(20,29),(30,39),(40,49),(50,59),(60,69),(70,79)]:
   d=df[(df.RIAGENDR==sex)&(df.RIDAGEYR>=lo)&(df.RIDAGEYR<=hi)&(df.WTMEC2YR>0)].sort_values(col)
   if len(d)<60:continue
   vals=d[col].to_numpy();w=d.WTMEC2YR.to_numpy();cdf=np.cumsum(w)/sum(w)
   q=[float(vals[min(np.searchsorted(cdf,p),len(vals)-1)]) for p in [.1,.25,.5,.75,.9]]
   out['cohorts'].append({'metric':metric,'sex':'male' if sex==1 else 'female','ageLow':lo,'ageHigh':hi,'n':len(d),'p10':q[0],'p25':q[1],'median':q[2],'p75':q[3],'p90':q[4]})
dest=pathlib.Path('web/public/data');dest.mkdir(exist_ok=True,parents=True);(dest/'nhanes.json').write_text(json.dumps(out,separators=(',',':')))
print(len(out['cohorts']),'cohorts exported')
