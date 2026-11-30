"use client";

import { useEffect, useId } from "react";

export type TipoConfirmacaoAvaliacao = "exclusao" | "substituicao";

interface ModalConfirmacaoAvaliacaoProps {
  aberto: boolean;
  tipo?: TipoConfirmacaoAvaliacao;
  titulo?: string;
  descricao?: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  carregando?: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}

const CONTEUDO_POR_TIPO: Record<
  TipoConfirmacaoAvaliacao,
  {
    titulo: string;
    descricao: string;
    textoConfirmar: string;
    textoCancelar: string;
  }
> = {
  exclusao: {
    titulo: "Excluir comentário",
    descricao:
      "Tem certeza que deseja excluir este comentário? Essa ação não poderá ser desfeita.",
    textoConfirmar: "Excluir",
    textoCancelar: "Cancelar",
  },
  substituicao: {
    titulo: "Substituir comentário anterior",
    descricao:
      "Você já possui um comentário para este profissional. O comentário anterior será excluído e substituído pelo novo. Deseja prosseguir?",
    textoConfirmar: "Prosseguir",
    textoCancelar: "Cancelar",
  },
};

export default function ModalConfirmacaoAvaliacao({
  aberto,
  tipo = "exclusao",
  titulo,
  descricao,
  textoConfirmar,
  textoCancelar,
  carregando = false,
  onConfirmar,
  onCancelar,
}: ModalConfirmacaoAvaliacaoProps) {
  const tituloId = useId();
  const descricaoId = useId();

  useEffect(() => {
    if (!aberto) return;

    const aoPressionarTecla = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !carregando) {
        onCancelar();
      }
    };

    window.addEventListener("keydown", aoPressionarTecla);
    return () => window.removeEventListener("keydown", aoPressionarTecla);
  }, [aberto, carregando, onCancelar]);

  if (!aberto) return null;

  const padrao = CONTEUDO_POR_TIPO[tipo];
  const tituloFinal = titulo ?? padrao.titulo;
  const descricaoFinal = descricao ?? padrao.descricao;
  const confirmarFinal = textoConfirmar ?? padrao.textoConfirmar;
  const cancelarFinal = textoCancelar ?? padrao.textoCancelar;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#26283c]/60 px-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={tituloId}
      aria-describedby={descricaoId}
      onClick={() => {
        if (!carregando) onCancelar();
      }}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#e3e7ec] bg-white p-6 shadow-lg"
        onClick={(evento) => evento.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#efe9fe] text-brand">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            </svg>
          </span>

          <div className="min-w-0 flex-1">
            <h2
              id={tituloId}
              className="text-[17px] leading-snug font-bold text-dark"
            >
              {tituloFinal}
            </h2>
            <p
              id={descricaoId}
              className="mt-2 text-xs leading-5 text-gray-600"
            >
              {descricaoFinal}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={carregando}
            onClick={onCancelar}
            className="h-9.5 cursor-pointer rounded-md border border-[#e3e7ec] bg-white px-4 text-xs font-semibold text-dark transition-colors hover:bg-[#f4f5f7] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cancelarFinal}
          </button>

          <button
            type="button"
            disabled={carregando}
            onClick={onConfirmar}
            className="h-9.5 cursor-pointer rounded-md bg-brand px-4 text-xs font-semibold text-white transition-colors hover:bg-[#6d28d9] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {carregando ? "Processando..." : confirmarFinal}
          </button>
        </div>
      </div>
    </div>
  );
}
