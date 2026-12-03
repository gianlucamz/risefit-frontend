"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import Estrelas from "./Estrelas";
import type { AvaliacaoProduto } from "@/data/produtoDetalhes";
import { useUsuarioLogado } from "@/lib/sessao";
import {
  editarComentarioAPI,
  enviarAvaliacaoAPI,
  excluirComentarioAPI,
  obterAvaliacoesProdutoAPI,
  type AvaliacaoAPI,
} from "@/services/api";

const VISIVEIS = 3;

interface AvaliacaoItemExibicao {
  chave: string;
  reviewId?: number;
  comentarioId?: number;
  autorId?: number;
  nome: string;
  nota: number;
  texto: string;
  util: number;
  atualizadoEm?: string;
}

function obterIniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "RF";
  return partes
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function mapearAvaliacaoAPI(item: AvaliacaoAPI): AvaliacaoItemExibicao | null {
  const comentarioObj = item.comentarios?.[0];
  const texto = comentarioObj?.conteudo?.trim() ?? "";
  if (!texto) return null;

  return {
    chave: `api-review-${item.id}`,
    reviewId: item.id,
    comentarioId: comentarioObj?.id,
    autorId: item.usuarioId,
    nome: item.usuario?.nome?.trim() || `Usuário #${item.usuarioId}`,
    nota: Number(item.nota) || 5,
    texto,
    util: 0,
    atualizadoEm: comentarioObj?.atualizadoEm ?? item.atualizadoEm,
  };
}

export default function ProdutoAvaliacoes({
  produtoId,
  avaliacoesIniciais = [],
  mediaInicial,
  totalInicial,
  onResumoChange,
}: {
  produtoId: number;
  avaliacoesIniciais?: AvaliacaoProduto[];
  mediaInicial?: number;
  totalInicial?: number;
  onResumoChange?: (resumo: {
    mediaNotas: number;
    totalAvaliacoes: number;
  }) => void;
}) {
  const usuario = useUsuarioLogado();
  const usuarioIdNumerico = useMemo(() => {
    const id = Number(usuario?.id);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }, [usuario?.id]);

  const nomeUsuario =
    (typeof usuario?.nome === "string" && usuario.nome.trim()) ||
    (typeof usuario?.nomeCompleto === "string" &&
      usuario.nomeCompleto.trim()) ||
    "Aluno RiseFit";

  const [itensAPI, setItensAPI] = useState<AvaliacaoItemExibicao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [verTodas, setVerTodas] = useState(false);
  const [uteis, setUteis] = useState<Record<string, boolean>>({});

  // Formulário de nova avaliação / atualização
  const [notaForm, setNotaForm] = useState<number>(5);
  const [comentarioForm, setComentarioForm] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mensagemFeedback, setMensagemFeedback] = useState<{
    tipo: "sucesso" | "erro";
    texto: string;
  } | null>(null);

  // Edição inline de comentário próprio
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [textoEdicao, setTextoEdicao] = useState("");
  const [notaEdicao, setNotaEdicao] = useState<number>(5);
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);
  const [excluindoId, setExcluindoId] = useState<number | null>(null);

  const carregarAvaliacoes = useCallback(async () => {
    setCarregando(true);
    try {
      const resumo = await obterAvaliacoesProdutoAPI(produtoId);
      const mapeadas = (resumo.avaliacoes ?? [])
        .map(mapearAvaliacaoAPI)
        .filter((item): item is AvaliacaoItemExibicao => Boolean(item));

      setItensAPI(mapeadas);
      onResumoChange?.({
        mediaNotas: resumo.mediaNotas,
        totalAvaliacoes: resumo.totalAvaliacoes,
      });
    } catch {
      // Em caso de falha na rede, mantém fallback inicial se existir
    } finally {
      setCarregando(false);
    }
  }, [produtoId, onResumoChange]);

  useEffect(() => {
    let cancelado = false;

    async function buscar() {
      try {
        const resumo = await obterAvaliacoesProdutoAPI(produtoId);
        if (!cancelado) {
          const mapeadas = (resumo.avaliacoes ?? [])
            .map(mapearAvaliacaoAPI)
            .filter((item): item is AvaliacaoItemExibicao => Boolean(item));

          setItensAPI(mapeadas);
          onResumoChange?.({
            mediaNotas: resumo.mediaNotas,
            totalAvaliacoes: resumo.totalAvaliacoes,
          });
        }
      } catch {
        // Mantém fallback estático se necessário
      } finally {
        if (!cancelado) {
          setCarregando(false);
        }
      }
    }

    void buscar();

    return () => {
      cancelado = true;
    };
  }, [produtoId, onResumoChange]);

  const listaCompleta = useMemo<AvaliacaoItemExibicao[]>(() => {
    if (itensAPI.length > 0 || !carregando) {
      if (itensAPI.length > 0) return itensAPI;
    }
    return avaliacoesIniciais.map((a, idx) => ({
      chave: `static-${idx}-${a.nome}`,
      nome: a.nome,
      nota: a.nota,
      texto: a.texto,
      util: a.util,
    }));
  }, [itensAPI, carregando, avaliacoesIniciais]);

  const listaVisivel = verTodas
    ? listaCompleta
    : listaCompleta.slice(0, VISIVEIS);

  async function handleEnviarAvaliacao(evento: React.FormEvent) {
    evento.preventDefault();
    setMensagemFeedback(null);

    if (!usuarioIdNumerico) {
      setMensagemFeedback({
        tipo: "erro",
        texto: "Faça login na sua conta para avaliar este produto.",
      });
      return;
    }

    const textoLimpo = comentarioForm.trim();
    if (!textoLimpo) {
      setMensagemFeedback({
        tipo: "erro",
        texto: "Escreva um comentário antes de enviar sua avaliação.",
      });
      return;
    }

    setEnviando(true);
    try {
      const resposta = await enviarAvaliacaoAPI({
        usuarioId: usuarioIdNumerico,
        produtoId,
        nota: notaForm,
        comentario: textoLimpo,
      });

      setComentarioForm("");
      setNotaForm(5);
      setMensagemFeedback({
        tipo: "sucesso",
        texto: "Sua avaliação foi salva com sucesso!",
      });

      onResumoChange?.({
        mediaNotas: resposta.mediaNotas,
        totalAvaliacoes: resposta.totalAvaliacoes,
      });

      await carregarAvaliacoes();
    } catch (err) {
      setMensagemFeedback({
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

  function iniciarEdicao(item: AvaliacaoItemExibicao) {
    if (!item.comentarioId) return;
    setEditandoId(item.comentarioId);
    setTextoEdicao(item.texto);
    setNotaEdicao(Math.max(1, Math.min(5, Math.round(item.nota))));
    setMensagemFeedback(null);
  }

  function cancelarEdicao() {
    setEditandoId(null);
    setTextoEdicao("");
  }

  async function salvarEdicaoComentario(comentarioId: number) {
    if (!usuarioIdNumerico) return;
    const textoLimpo = textoEdicao.trim();
    if (!textoLimpo) {
      setMensagemFeedback({
        tipo: "erro",
        texto: "O comentário não pode ficar vazio.",
      });
      return;
    }

    setSalvandoEdicao(true);
    setMensagemFeedback(null);
    try {
      await editarComentarioAPI(comentarioId, {
        usuarioId: usuarioIdNumerico,
        conteudo: textoLimpo,
        nota: notaEdicao,
      });

      setEditandoId(null);
      setMensagemFeedback({
        tipo: "sucesso",
        texto: "Comentário atualizado com sucesso!",
      });
      await carregarAvaliacoes();
    } catch (err) {
      setMensagemFeedback({
        tipo: "erro",
        texto:
          err instanceof Error
            ? err.message
            : "Não foi possível editar o comentário.",
      });
    } finally {
      setSalvandoEdicao(false);
    }
  }

  async function handleExcluirComentario(comentarioId: number) {
    if (!usuarioIdNumerico) return;

    setExcluindoId(comentarioId);
    setMensagemFeedback(null);
    try {
      await excluirComentarioAPI(comentarioId, usuarioIdNumerico);
      if (editandoId === comentarioId) {
        setEditandoId(null);
      }
      setMensagemFeedback({
        tipo: "sucesso",
        texto: "Comentário excluído.",
      });
      await carregarAvaliacoes();
    } catch (err) {
      setMensagemFeedback({
        tipo: "erro",
        texto:
          err instanceof Error
            ? err.message
            : "Não foi possível excluir o comentário.",
      });
    } finally {
      setExcluindoId(null);
    }
  }

  const exibirResumoTopo =
    typeof mediaInicial === "number" || typeof totalInicial === "number";

  return (
    <div>
      {exibirResumoTopo && (
        <div className="mb-6">
          <div className="mt-2 flex items-center gap-3">
            <span className="text-5xl font-semibold text-dark">
              {(mediaInicial ?? 0).toFixed(1).replace(".", ",")}
            </span>
            <Estrelas nota={mediaInicial ?? 0} tamanho={44} />
          </div>
          <p className="mt-1 text-[15px] text-gray-500">
            ({totalInicial ?? 0}{" "}
            {(totalInicial ?? 0) === 1 ? "Avaliação" : "Avaliações"})
          </p>
        </div>
      )}

      {/* Formulário para criar/atualizar avaliação */}
      <form
        onSubmit={handleEnviarAvaliacao}
        className="rounded-xl border border-[#e3e7ec] bg-[#f8f9fa] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
              {usuarioIdNumerico ? obterIniciais(nomeUsuario) : "?"}
            </span>
            <div>
              <p className="text-xs font-bold text-dark">
                {usuarioIdNumerico ? nomeUsuario : "Visitante"}
              </p>
              <p className="text-[11px] text-gray-500">
                {usuarioIdNumerico
                  ? "Avalie sua experiência com o produto"
                  : "Entre na sua conta para avaliar e comentar"}
              </p>
            </div>
          </div>

          <div
            className="flex flex-row-reverse justify-end gap-0.5"
            role="radiogroup"
            aria-label="Selecionar nota de 1 a 5 estrelas"
          >
            {[5, 4, 3, 2, 1].map((valor) => {
              const selecionado = notaForm === valor;
              return (
                <button
                  key={valor}
                  type="button"
                  onClick={() => setNotaForm(valor)}
                  aria-label={`${valor} ${valor === 1 ? "estrela" : "estrelas"}`}
                  aria-pressed={selecionado}
                  className={`peer cursor-pointer text-2xl leading-none transition-colors hover:text-brand peer-hover:text-brand ${
                    notaForm >= valor ? "text-brand" : "text-gray-300"
                  }`}
                >
                  ★
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-full border border-[#e3e7ec] bg-white px-3.5 py-2 focus-within:border-brand">
          <input
            type="text"
            value={comentarioForm}
            onChange={(e) => setComentarioForm(e.target.value)}
            placeholder={
              usuarioIdNumerico
                ? "Escreva seu comentário sobre o produto..."
                : "Faça login para deixar um comentário..."
            }
            disabled={!usuarioIdNumerico || enviando}
            maxLength={2000}
            className="min-w-0 flex-1 bg-transparent text-xs text-dark placeholder:text-gray-400 focus:outline-none disabled:cursor-not-allowed"
          />
          <button
            type="submit"
            disabled={!usuarioIdNumerico || enviando}
            className="cursor-pointer rounded-full bg-brand px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#6d28d9] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {enviando ? "Enviando..." : "Avaliar"}
          </button>
        </div>

        {!usuarioIdNumerico && (
          <p className="mt-2 text-[11px] text-gray-600">
            <Link
              href="/login"
              className="font-semibold text-brand hover:underline"
            >
              Faça seu login
            </Link>{" "}
            para publicar ou gerenciar sua avaliação.
          </p>
        )}

        {mensagemFeedback && (
          <p
            role="status"
            className={`mt-2 text-xs font-medium ${
              mensagemFeedback.tipo === "erro" ? "text-red-600" : "text-brand"
            }`}
          >
            {mensagemFeedback.texto}
          </p>
        )}
      </form>

      {/* Lista de avaliações */}
      {carregando && listaCompleta.length === 0 ? (
        <p className="mt-6 text-sm text-gray-500">Carregando avaliações...</p>
      ) : listaCompleta.length === 0 ? (
        <p className="mt-6 text-sm text-gray-500">
          Ainda não há avaliações para este produto. Seja o primeiro a avaliar!
        </p>
      ) : (
        <ul className="mt-8 space-y-8">
          {listaVisivel.map((a) => {
            const marcado = Boolean(uteis[a.chave]);
            const ehAutor =
              usuarioIdNumerico !== null &&
              a.autorId !== undefined &&
              a.autorId === usuarioIdNumerico;
            const estaEditando =
              a.comentarioId !== undefined && editandoId === a.comentarioId;

            return (
              <li
                key={a.chave}
                className="border-b border-gray-100 pb-6 last:border-b-0 last:pb-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex flex-wrap items-center gap-2 text-lg font-semibold text-dark lg:text-[19px]">
                    {a.nome}
                    <Estrelas nota={a.nota} tamanho={17} />
                  </p>

                  {ehAutor && a.comentarioId && !estaEditando && (
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => iniciarEdicao(a)}
                        className="cursor-pointer font-medium text-gray-600 transition-colors hover:text-brand"
                      >
                        Editar
                      </button>
                      <span className="text-gray-300">•</span>
                      <button
                        type="button"
                        disabled={excluindoId === a.comentarioId}
                        onClick={() => handleExcluirComentario(a.comentarioId!)}
                        className="cursor-pointer font-medium text-gray-600 transition-colors hover:text-red-600 disabled:opacity-50"
                      >
                        {excluindoId === a.comentarioId
                          ? "Excluindo..."
                          : "Excluir"}
                      </button>
                    </div>
                  )}
                </div>

                {estaEditando && a.comentarioId ? (
                  <div className="mt-3 space-y-2.5 rounded-lg border border-gray-200 bg-[#f8f9fa] p-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-dark">
                        Nota:
                      </span>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setNotaEdicao(n)}
                          className={`cursor-pointer text-lg leading-none ${
                            notaEdicao >= n ? "text-brand" : "text-gray-300"
                          }`}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={textoEdicao}
                      onChange={(e) => setTextoEdicao(e.target.value)}
                      maxLength={2000}
                      className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-xs text-dark focus:border-brand focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={salvandoEdicao}
                        onClick={() => salvarEdicaoComentario(a.comentarioId!)}
                        className="cursor-pointer rounded-md bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#6d28d9] disabled:opacity-50"
                      >
                        {salvandoEdicao ? "Salvando..." : "Salvar"}
                      </button>
                      <button
                        type="button"
                        onClick={cancelarEdicao}
                        className="cursor-pointer rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-[15px] leading-6 text-dark lg:pr-4">
                    {a.texto}
                  </p>
                )}

                <button
                  type="button"
                  aria-pressed={marcado}
                  onClick={() =>
                    setUteis((u) => ({ ...u, [a.chave]: !u[a.chave] }))
                  }
                  className={`mt-3 inline-flex h-8.5 cursor-pointer items-center gap-2 rounded-lg border px-5 text-sm transition-colors ${
                    marcado
                      ? "border-brand text-brand"
                      : "border-gray-300 text-dark hover:border-brand"
                  }`}
                >
                  É útil
                  <svg
                    width="17"
                    height="16"
                    viewBox="0 0 24 22"
                    fill={marcado ? "currentColor" : "none"}
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M7 10v11H2V10zM7 10l4.5-8.5c1.5 0 2.5 1.2 2.2 2.8L13 9h6.5a2.2 2.2 0 0 1 2.1 2.7l-1.8 7.6A2.2 2.2 0 0 1 17.7 21H7" />
                  </svg>
                  ({a.util + (marcado ? 1 : 0)})
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {listaCompleta.length > VISIVEIS && (
        <button
          type="button"
          onClick={() => setVerTodas((v) => !v)}
          className="mt-8 cursor-pointer text-sm font-medium text-brand hover:underline"
        >
          {verTodas ? "Ver menos" : "Ver mais"}
        </button>
      )}
    </div>
  );
}