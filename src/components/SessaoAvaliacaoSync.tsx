"use client";

import { useEffect } from "react";
import { editarComentarioAPI, excluirComentarioAPI } from "@/services/api";

interface SessaoAvaliacaoSyncProps {
  profissionalId: string;
  autoresComComentario: number[];
}

export default function SessaoAvaliacaoSync({
  profissionalId,
  autoresComComentario,
}: SessaoAvaliacaoSyncProps) {
  useEffect(() => {
    let usuarioAtual: Record<string, unknown> | null = null;

    try {
      const chaves = ["risefit_usuario", "usuario", "user", "auth_user"];
      const storages = [window.localStorage, window.sessionStorage];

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
            usuarioAtual = obj;
            break;
          }
        }
        if (usuarioAtual) break;
      }
    } catch {
      // Ignora erros de leitura do storage
    }

    const usuarioId = usuarioAtual ? Number(usuarioAtual.id) : 0;
    const form = document.getElementById(
      `form-avaliacao-${profissionalId}`,
    ) as HTMLFormElement | null;
    const inputUsuario = document.getElementById(
      `usuario-id-avaliacao-${profissionalId}`,
    ) as HTMLInputElement | null;
    const inputComentario = form?.querySelector(
      'input[name="comentario"]',
    ) as HTMLInputElement | null;
    const avatar = document.getElementById(
      `avatar-avaliacao-${profissionalId}`,
    );
    const linkLogin = document.getElementById(
      `link-login-avaliacao-${profissionalId}`,
    );

    if (usuarioAtual && usuarioId > 0) {
      if (inputUsuario) inputUsuario.value = String(usuarioId);
      if (linkLogin) linkLogin.style.display = "none";
      if (avatar && typeof usuarioAtual.nome === "string") {
        const iniciais = usuarioAtual.nome
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => (p[0] ? p[0].toUpperCase() : ""))
          .join("");
        if (iniciais) avatar.textContent = iniciais;
      }
    }

    let comentarioEmEdicaoId: number | null = null;

    // Exibe botões Editar/Excluir apenas nos comentários do usuário logado
    const acoesComentarios = document.querySelectorAll<HTMLElement>(
      `[data-acoes-comentario-profissional="${profissionalId}"]`,
    );

    const cleanups: (() => void)[] = [];

    acoesComentarios.forEach((container) => {
      const autorId = Number(container.dataset.autorId);
      const commentId = Number(container.dataset.comentarioId);
      const textoAtual = container.dataset.comentarioTexto ?? "";
      const notaAtual = Number(container.dataset.nota || 5);

      if (!usuarioId || autorId !== usuarioId || !commentId) {
        container.classList.add("hidden");
        return;
      }

      container.classList.remove("hidden");
      container.classList.add("flex");

      const btnEditar = container.querySelector<HTMLButtonElement>(
        "[data-acao='editar']",
      );
      const btnExcluir = container.querySelector<HTMLButtonElement>(
        "[data-acao='excluir']",
      );

      if (btnEditar) {
        const onEditar = () => {
          comentarioEmEdicaoId = commentId;
          if (inputComentario) {
            inputComentario.value = textoAtual;
            inputComentario.placeholder = "Editando seu comentário...";
            inputComentario.focus();
          }
          const radioNota = form?.querySelector<HTMLInputElement>(
            `input[name="nota"][value="${Math.max(1, Math.min(5, Math.round(notaAtual)))}"]`,
          );
          if (radioNota) {
            radioNota.checked = true;
          }
        };
        btnEditar.addEventListener("click", onEditar);
        cleanups.push(() => btnEditar.removeEventListener("click", onEditar));
      }

      if (btnExcluir) {
        const onExcluir = async () => {
          const confirmar = window.confirm(
            "Tem certeza que deseja excluir este comentário?",
          );
          if (!confirmar) return;

          btnExcluir.disabled = true;
          try {
            await excluirComentarioAPI(commentId, usuarioId);
            window.location.reload();
          } catch (err) {
            btnExcluir.disabled = false;
            window.alert(
              err instanceof Error
                ? err.message
                : "Não foi possível excluir o comentário.",
            );
          }
        };
        btnExcluir.addEventListener("click", onExcluir);
        cleanups.push(() => btnExcluir.removeEventListener("click", onExcluir));
      }
    });

    // Intercepta o envio do formulário para edição ou aviso de substituição
    if (form) {
      const onSubmit = async (e: SubmitEvent) => {
        const textoDigitado = inputComentario?.value.trim() ?? "";

        // Se estiver editando um comentário existente, salva via PATCH
        if (comentarioEmEdicaoId && usuarioId > 0) {
          e.preventDefault();
          if (!textoDigitado) {
            window.alert("Digite um texto para atualizar o comentário.");
            return;
          }
          const notaMarcada = Number(
            form.querySelector<HTMLInputElement>('input[name="nota"]:checked')
              ?.value || 5,
          );
          try {
            await editarComentarioAPI(comentarioEmEdicaoId, {
              usuarioId,
              conteudo: textoDigitado,
              nota: notaMarcada,
            });
            window.location.reload();
          } catch (err) {
            window.alert(
              err instanceof Error
                ? err.message
                : "Não foi possível editar o comentário.",
            );
          }
          return;
        }

        // Se já existe comentário deste usuário neste profissional e ele está enviando um novo comentário
        if (
          usuarioId > 0 &&
          textoDigitado.length > 0 &&
          autoresComComentario.includes(usuarioId)
        ) {
          const prosseguir = window.confirm(
            "Você já possui um comentário para este profissional. O comentário anterior será excluído e substituído pelo novo. Deseja prosseguir?",
          );
          if (!prosseguir) {
            e.preventDefault();
          }
        }
      };

      form.addEventListener("submit", onSubmit);
      cleanups.push(() => form.removeEventListener("submit", onSubmit));
    }

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [profissionalId, autoresComComentario]);

  return null;
}
