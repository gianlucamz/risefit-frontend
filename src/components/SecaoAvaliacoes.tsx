"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useUsuarioLogado } from "@/lib/sessao";
import {
  enviarAvaliacaoAPI,
  obterAvaliacoesProfissionalAPI,
  type AvaliacaoAPI,
} from "@/services/api";

function obterIniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "RF";
  return partes
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function EstrelasVisual({ nota }: { nota: number }) {
  const arredondada = Math.max(1, Math.min(5, Math.round(nota)));
  return (
    <span
      className="inline-flex items-center gap-0.5 text-xs leading-none text-brand"
      aria-label={`${nota} de 5 estrelas`}
    >
      {[1, 2, 3, 4, 5].map((estrela) => (
        <span key={estrela}>{estrela <= arredondada ? "★" : "☆"}</span>
      ))}
    </span>
  );
}

interface SecaoAvaliacoesProps {
  profissionalId: number;
  mediaInicial?: number;
  totalInicial?: number;
  onResumoChange?: (resumo: {
    mediaNotas: number;
    totalAvaliacoes: number;
  }) => void;
}

export default function SecaoAvaliacoes({
  profissionalId,
  mediaInicial = 0,
  totalInicial = 0,
  onResumoChange,
}: SecaoAvaliacoesProps) {
  const usuario = useUsuarioLogado();
  const usuarioId = usuario ? Number(usuario.id) : null;
  const nomeUsuarioLogado =
    typeof usuario?.nome === "string" && usuario.nome.trim()
      ? usuario.nome.trim()
      : "Aluno";

  const [avaliacoes, setAvaliacoes] = useState<AvaliacaoAPI[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [notaSelecionada, setNotaSelecionada] = useState(5);
  const [hoverNota, setHoverNota] = useState(0);
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [feedback, setFeedback] = useState<{
    tipo: "sucesso" | "erro";
    texto: string;
  } | null>(null);

  useEffect(() => {
    let ativo = true;

    obterAvaliacoesProfissionalAPI(profissionalId)
      .then((resumo) => {
        if (!ativo) return;
        setAvaliacoes(resumo.avaliacoes ?? []);
        onResumoChange?.({
          mediaNotas: resumo.mediaNotas ?? 0,
          totalAvaliacoes: resumo.totalAvaliacoes ?? 0,
        });
      })
      .catch(() => {
        if (!ativo) return;
        onResumoChange?.({
          mediaNotas: mediaInicial,
          totalAvaliacoes: totalInicial,
        });
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [profissionalId, mediaInicial, totalInicial, onResumoChange]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;

    if (!usuarioId || !Number.isSafeInteger(usuarioId) || usuarioId <= 0) {
      setFeedback({
        tipo: "erro",
        texto: "Faça login na sua conta para avaliar este profissional.",
      });
      return;
    }

    setEnviando(true);
    setFeedback(null);

    try {
      const resposta = await enviarAvaliacaoAPI({
        usuarioId,
        profissionalId,
        nota: notaSelecionada,
        comentario: comentario.trim() || undefined,
      });

      setComentario("");
      onResumoChange?.({
        mediaNotas: resposta.mediaNotas,
        totalAvaliacoes: resposta.totalAvaliacoes,
      });

      const atualizado = await obterAvaliacoesProfissionalAPI(profissionalId);
      setAvaliacoes(atualizado.avaliacoes ?? []);
      onResumoChange?.({
        mediaNotas: atualizado.mediaNotas,
        totalAvaliacoes: atualizado.totalAvaliacoes,
      });

      setFeedback({
        tipo: "sucesso",
        texto: "Avaliação enviada com sucesso!",
      });
    } catch (err) {
      setFeedback({
        tipo: "erro",
        texto:
          err instanceof Error
            ? err.message
            : "Não foi possível enviar sua avaliação.",
      });
    } finally {
      setEnviando(false);
    }
  }

  const notaAtiva = hoverNota || notaSelecionada;

  return (
    <div className="flex h-full flex-col justify-between">
      <div>
        <h2 className="text-[17px] font-bold text-dark">Avaliações</h2>

        {carregando ? (
          <p className="mt-4 text-xs text-gray-500">Carregando avaliações...</p>
        ) : avaliacoes.length === 0 ? (
          <p className="mt-4 text-xs leading-5 text-gray-500">
            Ainda não há avaliações para este profissional. Seja o primeiro a
            avaliar!
          </p>
        ) : (
          <div className="mt-4 max-h-56 space-y-4 overflow-y-auto pr-1">
            {avaliacoes.map((item) => {
              const nomeAutor =
                item.usuario?.nome?.trim() || `Usuário #${item.usuarioId}`;
              const comentarioTexto = item.comentarios?.[0]?.conteudo;

              return (
                <article
                  key={item.id}
                  className="border-b border-[#f0eef5] pb-3.5 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#efe9fe] text-xs font-bold text-brand">
                      {obterIniciais(nomeAutor)}
                    </span>

                    <div>
                      <p className="text-[13px] font-bold leading-tight text-dark">
                        {nomeAutor}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <EstrelasVisual nota={item.nota} />
                        <span className="text-[11px] font-semibold text-gray-500">
                          {item.nota.toFixed(1)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {comentarioTexto && (
                    <p className="mt-2.5 text-xs leading-5 text-gray-600">
                      {comentarioTexto}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Formulário inferior no padrão da referência */}
      <form onSubmit={handleSubmit} className="mt-5 pt-2">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div
            className="flex items-center gap-0.5"
            role="group"
            aria-label="Selecionar nota de 1 a 5 estrelas"
          >
            {[1, 2, 3, 4, 5].map((estrela) => (
              <button
                key={estrela}
                type="button"
                onMouseEnter={() => setHoverNota(estrela)}
                onMouseLeave={() => setHoverNota(0)}
                onClick={() => setNotaSelecionada(estrela)}
                className="cursor-pointer px-0.5 text-sm text-brand transition-transform hover:scale-110"
                aria-label={`${estrela} ${estrela === 1 ? "estrela" : "estrelas"}`}
              >
                {estrela <= notaAtiva ? "★" : "☆"}
              </button>
            ))}
            <span className="ml-1.5 text-[11px] font-medium text-gray-500">
              {notaAtiva.toFixed(1)}
            </span>
          </div>

          {!usuarioId && !carregando && (
            <Link
              href="/login"
              className="text-[11px] font-semibold text-brand hover:underline"
            >
              Entrar para avaliar
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2.5 rounded-full border border-[#e8eaef] bg-[#f4f5f7] px-2.5 py-1.5 focus-within:border-brand focus-within:bg-white">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#26283c] text-[11px] font-bold text-white">
            {usuarioId ? obterIniciais(nomeUsuarioLogado) : "?"}
          </span>

          <input
            type="text"
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            placeholder="Deixe seu comentário..."
            maxLength={2000}
            className="min-w-0 flex-1 bg-transparent text-xs text-dark placeholder:text-gray-400 focus:outline-none"
          />

          <button
            type="submit"
            disabled={enviando}
            aria-label="Enviar avaliação"
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#c4b5fd] text-brand transition-colors hover:bg-brand hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 14 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M7 12V2M2 7l5-5 5 5" />
            </svg>
          </button>
        </div>

        {feedback && (
          <p
            role="status"
            className={`mt-2 text-[11px] font-medium ${
              feedback.tipo === "sucesso" ? "text-emerald-700" : "text-red-600"
            }`}
          >
            {feedback.texto}
          </p>
        )}
      </form>
    </div>
  );
}
