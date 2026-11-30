import { Button } from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { useAppDispatch } from "../../../../redux/hooks";
import { refreshUserSession } from "../../../../redux/thunks/session";

export default function AuthentikLogin() {
  const dispatch = useAppDispatch();
  const started = useRef(false);
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const api = "/api/v4/session/authentik";
    void fetch(api + "/enabled").then(r => r.json()).then(data => setEnabled(data.enabled === true)).catch(() => {});
    const query = new URLSearchParams(location.search);
    const state = query.get("state");
    if (!state || (!query.has("code") && !query.has("error"))) return;
    history.replaceState(null, "", location.pathname);
    if (query.has("error")) {
      enqueueSnackbar("authentik 登录未完成", { variant: "error" });
      return;
    }
    void fetch(api + "/finish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: query.get("code"), state }),
    }).then(async response => {
      if (response.status === 409) throw new Error("该邮箱已有网盘账号，请使用原登录方式并联系管理员。");
      if (!response.ok) throw new Error("authentik 登录未完成，请确认使用内部账号后重试。");
      const result = await response.json();
      if (result.code !== 0 || !result.data?.token) throw new Error("无法建立网盘会话。");
      dispatch(refreshUserSession(result.data, null));
    }).catch(e => enqueueSnackbar(e.message, { variant: "error" }));
  }, [dispatch]);
  return enabled ? <Button fullWidth variant="outlined" sx={{ mt: 2 }} href="/api/v4/session/authentik/start">使用 authentik 登录</Button> : null;
}
