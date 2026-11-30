import { Alert, MenuItem, Select, Stack, TextField, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import SessionManager from "../../../../session";

type Choice = { id: number; name: string };
type Kind = "user" | "group" | "internal";
type Role = "" | "read" | "edit";
type Rules = { internal_default?: Role; users?: Record<string, Role>; groups?: Record<string, Role> };
type Response = { acl: Rules; users: Choice[] | null; groups: Choice[] | null };

export default function FolderAccess({ id }: {id:string}) {
 const [query,setQuery]=useState("");
 const [data,setData]=useState<Response>();
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const [revision,refresh]=useState(0);
 const url="/api/v4/folder-acl/"+encodeURIComponent(id);
 useEffect(()=>{
  const abort=new AbortController();
  const timer=setTimeout(async()=>{
   try {
    const res=await fetch(url+"?q="+encodeURIComponent(query.trim()),{signal:abort.signal,headers:{Authorization:"Bearer "+await SessionManager.getAccessToken()}});
    if(res.status===404){setData(undefined);return}
    if(!res.ok)throw Error();
    setData(await res.json());setError("");
   }catch{if(!abort.signal.aborted)setError("读取协作权限失败")}
  },180);
  return ()=>{clearTimeout(timer);abort.abort()};
 },[url,query,revision]);
 async function change(kind:Kind,id:number,role:Role) {
  setBusy(true);
  try {
   const res=await fetch(url,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await SessionManager.getAccessToken()},body:JSON.stringify({kind,id,role})});
   if(!res.ok)throw Error();
   refresh(x=>x+1);
  }catch{setError("保存失败，请重新打开分享窗口后重试")}finally{setBusy(false)}
 }
 const row=(kind:Kind,c:Choice,role:Role="")=><Stack key={kind+c.id} direction="row" alignItems="center" justifyContent="space-between">
  <Typography>{c.name}</Typography>
  <Select size="small" displayEmpty value={role} inputProps={{"aria-label":c.name+"的权限"}} disabled={busy} onChange={e=>change(kind,c.id,e.target.value as Role)}>
   <MenuItem value="">未单独授权</MenuItem><MenuItem value="read">只读</MenuItem><MenuItem value="edit">编辑</MenuItem>
  </Select>
 </Stack>;
 if(!data)return error?<Alert severity="error">{error}</Alert>:null;
 return <Stack spacing={1.25} sx={{mt:2,mb:2}}>
  <Typography variant="subtitle2">文件夹协作权限</Typography>
  <TextField size="small" label="搜索用户昵称或完整邮箱" value={query} onChange={e=>setQuery(e.target.value)}/>
  {(data.users||[]).map(c=>row("user",c,data.acl.users?.[c.id]))}
  <Typography variant="caption">Cloudreve 用户组</Typography>
  {data.acl.internal_default && row("internal",{id:1,name:"内部 SSO 成员"},data.acl.internal_default)}
  {(data.groups||[]).map(c=>row("group",c,data.acl.groups?.[c.id]))}
  {error&&<Alert severity="error">{error}</Alert>}
 </Stack>
}
