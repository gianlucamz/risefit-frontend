"use client";

import { useEffect } from "react";

export default function SessaoAvaliacaoSync({
  profissionalId,
}: {
  profissionalId: string;
}) {
  useEffect(() => {
    try {
      const chaves = ["risefit_usuario", "usuario", "user", "auth_user"];
      const storages = [window.localStorage, window.sessionStorage];
      let usuario: Record<string, unknown> | null = null;

      for (const storage of storages) {
        for (const chave of chaves) {
          const raw = storage.getItem(chave);
          if (!raw) continue;
          const parsed: unknown = JSON.parse(raw);
          const obj =
            typeof parsed === "object" &&
            parsed !== null &&
            "usuario" in parsed &&
            typeof (parsed as { usuario?: unknown }).usuario === "object" &&
            (parsed as { usuario?: unknown }).usuario !== null
              ? (parsed as { usuario: Record<string, unknown> }).usuario
              : typeof parsed === "object" && parsed !== null
                ? (parsed as Record<string, unknown>)
                : null;

          if (obj && Number(obj.id) > 0) {
            usuario = obj;
            break;
          }
        }
        if (usuario) break;
      }

      if (!usuario) return;

      const input = document.getElementById(
        `usuario-id-avaliacao-${profissionalId}`,
      ) as HTMLInputElement | null;
      const avatar = document.getElementById(
        `avatar-avaliacao-${profissionalId}`,
      );
      const linkLogin = document.getElementById(
        `link-login-avaliacao-${profissionalId}`,
      );

      if (input) input.value = String(usuario.id);
      if (linkLogin) linkLogin.style.display = "none";
      if (avatar && typeof usuario.nome === "string") {
        const iniciais = usuario.nome
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => (p[0] ? p[0].toUpperCase() : ""))
          .join("");
        if (iniciais) avatar.textContent = iniciais;
      }
    } catch {
      // Ignora erros de leitura do storage
    }
  }, [profissionalId]);

  return null;
}
