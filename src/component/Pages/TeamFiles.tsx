import { Button, Box, Typography, List, ListItemButton, Alert } from "@mui/material";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import SessionManager from "../../session";

type Entry = { name: string; folder: boolean };
async function request(path: string, options: RequestInit = {}, list = false) {
  const params = new URLSearchParams({ path });
  if (list) params.set("list", "1");
  const token = await SessionManager.getAccessToken();
  const response = await fetch("/api/v4/team/files?" + params, {
    ...options, headers: { ...options.headers, Authorization: "Bearer " + token },
  });
  if (!response.ok) throw new Error(response.status === 403 ? "请使用内部 SSO 账号登录。" : "文件操作失败（" + response.status + "）");
  return response;
}
export default function TeamFiles() {
  const [params, setParams] = useSearchParams();
  const path = params.get("path") || "";
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [revision, setRevision] = useState(0);
  const child = (name: string) => [path, name].filter(Boolean).join("/");
  const open = (next: string) => setParams(next ? { path: next } : {});
  useEffect(() => {
    let active = true;
    setError(""); setEntries([]);
    request(path, {}, true).then(r => r.text()).then(xml => {
      const doc = new DOMParser().parseFromString(xml, "application/xml");
      const rows: Entry[] = [];
      for (const row of Array.from(doc.getElementsByTagNameNS("DAV:", "response"))) {
        const href = row.getElementsByTagNameNS("DAV:", "href")[0]?.textContent || "";
        const rel = decodeURIComponent(new URL(href, location.origin).pathname).replace(/^\/dav\/?/, "").replace(/\/$/, "");
        if (!rel || rel === path) continue;
        rows.push({ name: rel.split("/").pop()!, folder: row.getElementsByTagNameNS("DAV:", "collection").length > 0 });
      }
      if (active) setEntries(rows.sort((a,b) => Number(b.folder)-Number(a.folder) || a.name.localeCompare(b.name)));
    }).catch(e => { if (active) setError(e.message) });
    return () => { active = false };
  }, [path, revision]);
  async function upload(files: File[]) {
    try {
      for (const file of files) {
        const exists = entries.some(e => e.name === file.name);
        if (exists && !window.confirm("替换已有文件「" + file.name + "」？")) continue;
        setBusy(file.name);
        await request(child(file.name), { method:"PUT", body:file, headers: exists ? {} : {"If-None-Match":"*"} });
      }
    } catch(e) { setError(String(e)) } finally { setBusy(""); setRevision(v=>v+1) }
  }
  async function createFolder() {
    const name = window.prompt("文件夹名称");
    if (!name || name.includes("/") || name.includes("\\")) return;
    try { await request(child(name), {method:"POST"}); setRevision(v=>v+1) } catch(e) { setError(String(e)) }
  }
  async function download(name: string) {
    try { const link = await (await request(child(name))).json(); window.location.assign(link.url) } catch(e) {setError(String(e))}
  }
  return <Box sx={{p:3}}>
    <Typography variant="h5">团队资料{path && " / " + path}</Typography>
    {path && <Button onClick={()=>open(path.split("/").slice(0,-1).join("/"))}>上一级</Button>}
    <Button component="label" disabled={!!busy}>上传文件<input hidden multiple type="file" onChange={e=>{void upload(Array.from(e.target.files || []));e.target.value=""}}/></Button>
    <Button onClick={createFolder}>新建文件夹</Button>
    {busy && <Typography>正在上传 {busy}</Typography>}
    {error && <Alert severity="error">{error}</Alert>}
    <List>{entries.map(e=><ListItemButton key={e.name} onClick={()=>e.folder ? open(child(e.name)) : void download(e.name)}>{e.name}{e.folder && "/"}</ListItemButton>)}</List>
  </Box>;
}
