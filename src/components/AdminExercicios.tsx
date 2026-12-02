"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  atualizarExercicioAPI,
  criarExercicioAPI,
  excluirExercicioAPI,
  obterExerciciosAPI,
  type ExercicioAPI,
  type NivelExercicio,
} from "@/services/api";

interface AdminExerciciosProps {
  onTotalChange?: (total: number) => void;
}

const inputClasse =
  "w-full border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-dark placeholder:text-gray-400 focus:border-brand focus:outline-none";

const NIVEIS: NivelExercicio[] = ["INICIANTE", "INTERMEDIARIO", "AVANCADO"];

export default function AdminExercicios({
  onTotalChange,
}: AdminExerciciosProps) {
  const [exercicios, setExercicios] = useState<ExercicioAPI[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);

  const [mensagem, setMensagem] = useState<{
    tipo: "sucesso" | "erro";
    texto: string;
  } | null>(null);

  // Formulário de criação
  const [nome, setNome] = useState("");
  const [grupoMuscular, setGrupoMuscular] = useState("");
  const [nivel, setNivel] = useState<NivelExercicio>("INICIANTE");
  const [descricao, setDescricao] = useState("");
  const [passoAPasso, setPassoAPasso] = useState("");
  const [errosComuns, setErrosComuns] = useState("");
  const [urlVideo, setUrlVideo] = useState("");
  const [criando, setCriando] = useState(false);

  // Edição inline
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [editNome, setEditNome] = useState("");
  const [editGrupoMuscular, setEditGrupoMuscular] = useState("");
  const [editNivel, setEditNivel] = useState<NivelExercicio>("INICIANTE");
  const [editDescricao, setEditDescricao] = useState("");
  const [editPassoAPasso, setEditPassoAPasso] = useState("");
  const [editErrosComuns, setEditErrosComuns] = useState("");
  const [editUrlVideo, setEditUrlVideo] = useState("");
  const [editAtivo, setEditAtivo] = useState(true);
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  // Confirmação de exclusão e processamento
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<
    number | null
  >(null);
  const [processandoId, setProcessandoId] = useState<number | null>(null);

  // Filtros
  const [busca, setBusca] = useState("");
  const [filtroNivel, setFiltroNivel] = useState<string>("TODOS");

  const carregarLista = useCallback(async () => {
    const dados = await obterExerciciosAPI();
    setExercicios(dados);
    onTotalChange?.(dados.length);
  }, [onTotalChange]);

  useEffect(() => {
    let ativo = true;

    obterExerciciosAPI()
      .then((dados) => {
        if (!ativo) return;
        setExercicios(dados);
        onTotalChange?.(dados.length);
      })
      .catch((e) => {
        if (!ativo) return;
        setMensagem({
          tipo: "erro",
          texto:
            e instanceof Error ? e.message : "Erro ao carregar exercícios.",
        });
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [onTotalChange]);

  async function handleAtualizar() {
    setAtualizando(true);
    setMensagem(null);
    try {
      await carregarLista();
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto: e instanceof Error ? e.message : "Erro ao atualizar exercícios.",
      });
    } finally {
      setAtualizando(false);
    }
  }

  async function handleCriar(e: React.FormEvent) {
    e.preventDefault();
    if (criando) return;

    setCriando(true);
    setMensagem(null);

    try {
      const criado = await criarExercicioAPI({
        nome: nome.trim(),
        grupoMuscular: grupoMuscular.trim(),
        nivel,
        passoAPasso: passoAPasso.trim(),
        ...(descricao.trim() ? { descricao: descricao.trim() } : {}),
        ...(errosComuns.trim() ? { errosComuns: errosComuns.trim() } : {}),
        ...(urlVideo.trim() ? { urlVideo: urlVideo.trim() } : {}),
      });

      setNome("");
      setGrupoMuscular("");
      setNivel("INICIANTE");
      setDescricao("");
      setPassoAPasso("");
      setErrosComuns("");
      setUrlVideo("");

      await carregarLista();
      setMensagem({
        tipo: "sucesso",
        texto: `Exercício "${criado.nome}" (#${criado.id}) cadastrado com sucesso!`,
      });
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto:
          e instanceof Error
            ? e.message
            : "Não foi possível criar o exercício.",
      });
    } finally {
      setCriando(false);
    }
  }

  function iniciarEdicao(item: ExercicioAPI) {
    setEditandoId(item.id);
    setEditNome(item.nome);
    setEditGrupoMuscular(item.grupoMuscular);
    setEditNivel(item.nivel || "INICIANTE");
    setEditDescricao(item.descricao || "");
    setEditPassoAPasso(item.passoAPasso || "");
    setEditErrosComuns(item.errosComuns || "");
    setEditUrlVideo(item.urlVideo || "");
    setEditAtivo(Boolean(item.ativo));
    setConfirmandoExclusaoId(null);
    setMensagem(null);
  }

  async function handleSalvarEdicao(id: number) {
    if (salvandoEdicao) return;

    setSalvandoEdicao(true);
    setMensagem(null);

    try {
      await atualizarExercicioAPI(id, {
        nome: editNome.trim(),
        grupoMuscular: editGrupoMuscular.trim(),
        nivel: editNivel,
        passoAPasso: editPassoAPasso.trim(),
        descricao: editDescricao.trim() || null,
        errosComuns: editErrosComuns.trim() || null,
        urlVideo: editUrlVideo.trim() || null,
        ativo: editAtivo,
      });

      setEditandoId(null);
      await carregarLista();
      setMensagem({
        tipo: "sucesso",
        texto: `Exercício #${id} atualizado com sucesso!`,
      });
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto:
          e instanceof Error
            ? e.message
            : "Não foi possível atualizar o exercício.",
      });
    } finally {
      setSalvandoEdicao(false);
    }
  }

  async function handleExcluir(id: number) {
    setProcessandoId(id);
    setMensagem(null);
    try {
      await excluirExercicioAPI(id);
      setConfirmandoExclusaoId(null);
      await carregarLista();
      setMensagem({
        tipo: "sucesso",
        texto: `Exercício #${id} removido com sucesso.`,
      });
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto:
          e instanceof Error
            ? e.message
            : "Não foi possível excluir o exercício.",
      });
    } finally {
      setProcessandoId(null);
    }
  }

  const ativos = exercicios.filter((ex) => ex.ativo).length;
  const inativos = exercicios.length - ativos;

  const listaFiltrada = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return exercicios.filter((item) => {
      const bateNivel = filtroNivel === "TODOS" || item.nivel === filtroNivel;
      const bateBusca =
        !termo ||
        String(item.id).includes(termo) ||
        item.nome.toLowerCase().includes(termo) ||
        item.grupoMuscular.toLowerCase().includes(termo);
      return bateNivel && bateBusca;
    });
  }, [exercicios, busca, filtroNivel]);

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-3 gap-4">
        <div className="border border-gray-200 p-4 sm:p-5">
          <p className="text-sm text-gray-500">Total</p>
          <p className="mt-2 text-3xl font-bold text-dark">
            {exercicios.length}
          </p>
        </div>
        <div className="border border-gray-200 p-4 sm:p-5">
          <p className="text-sm text-gray-500">Ativos</p>
          <p className="mt-2 text-3xl font-bold text-dark">{ativos}</p>
        </div>
        <div className="border border-gray-200 p-4 sm:p-5">
          <p className="text-sm text-gray-500">Inativos</p>
          <p className="mt-2 text-3xl font-bold text-dark">{inativos}</p>
        </div>
      </section>

      {mensagem && (
        <div
          role="status"
          className={`border-l-4 p-4 text-sm font-medium ${
            mensagem.tipo === "sucesso"
              ? "border-emerald-600 bg-emerald-50 text-emerald-800"
              : "border-red-600 bg-red-50 text-red-700"
          }`}
        >
          {mensagem.texto}
        </div>
      )}

      <section className="border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-200 p-4 sm:px-5">
          <h2 className="text-base font-semibold text-dark">
            Adicionar exercício
          </h2>
        </div>

        <form onSubmit={handleCriar} className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                Nome do exercício *
              </label>
              <input
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Supino reto com barra"
                className={inputClasse}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                Grupo muscular *
              </label>
              <input
                type="text"
                required
                value={grupoMuscular}
                onChange={(e) => setGrupoMuscular(e.target.value)}
                placeholder="Ex: Peitoral"
                className={inputClasse}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                Nível *
              </label>
              <select
                value={nivel}
                onChange={(e) => setNivel(e.target.value as NivelExercicio)}
                className={inputClasse}
              >
                {NIVEIS.map((nv) => (
                  <option key={nv} value={nv}>
                    {nv}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                Descrição (opcional)
              </label>
              <input
                type="text"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Resumo do exercício"
                className={inputClasse}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                URL do vídeo (opcional)
              </label>
              <input
                type="url"
                value={urlVideo}
                onChange={(e) => setUrlVideo(e.target.value)}
                placeholder="https://..."
                className={inputClasse}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-600">
              Passo a passo *
            </label>
            <textarea
              rows={3}
              required
              value={passoAPasso}
              onChange={(e) => setPassoAPasso(e.target.value)}
              placeholder="Descreva a execução correta do exercício..."
              className={inputClasse}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-600">
              Erros comuns (opcional)
            </label>
            <textarea
              rows={2}
              value={errosComuns}
              onChange={(e) => setErrosComuns(e.target.value)}
              placeholder="Ex: Tirar os ombros do banco ou quicar a barra no peito"
              className={inputClasse}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="submit"
              disabled={criando}
              className="cursor-pointer bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6d28d9] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {criando ? "Criando..." : "Adicionar exercício"}
            </button>
          </div>
        </form>
      </section>

      <section className="border border-gray-200 bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:px-5">
          <h2 className="text-base font-semibold text-dark">
            Exercícios cadastrados
          </h2>

          <button
            type="button"
            disabled={atualizando}
            onClick={handleAtualizar}
            className="cursor-pointer border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {atualizando ? "Atualizando..." : "Atualizar lista"}
          </button>
        </div>

        <div className="p-4 sm:p-5">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por ID, nome ou grupo muscular..."
              aria-label="Buscar exercícios"
              className={`${inputClasse} sm:max-w-80`}
            />

            <select
              value={filtroNivel}
              onChange={(e) => setFiltroNivel(e.target.value)}
              aria-label="Filtrar por nível"
              className={`${inputClasse} sm:max-w-56`}
            >
              <option value="TODOS">Todos os níveis</option>
              {NIVEIS.map((nv) => (
                <option key={nv} value={nv}>
                  {nv}
                </option>
              ))}
            </select>
          </div>

          {carregando ? (
            <p className="py-6 text-sm text-gray-500">
              Carregando exercícios...
            </p>
          ) : listaFiltrada.length === 0 ? (
            <p className="py-6 text-sm text-gray-500">
              Nenhum exercício encontrado.
            </p>
          ) : (
            <div className="divide-y divide-gray-200">
              {listaFiltrada.map((item) => {
                const estaEditando = editandoId === item.id;
                const confirmandoExclusao = confirmandoExclusaoId === item.id;

                return (
                  <article key={item.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-sm font-semibold text-dark">
                          #{item.id} • {item.nome}{" "}
                          <span className="font-normal text-gray-500">
                            • {item.grupoMuscular} • {item.nivel}
                          </span>
                        </p>
                      </div>

                      <span
                        className={`text-xs font-semibold ${
                          item.ativo ? "text-emerald-700" : "text-amber-700"
                        }`}
                      >
                        {item.ativo ? "ATIVO" : "INATIVO"}
                      </span>
                    </div>

                    {estaEditando ? (
                      <div className="mt-4 space-y-3 border border-gray-200 bg-gray-50 p-4">
                        <div className="grid gap-3 sm:grid-cols-3">
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-gray-600">
                              Nome
                            </label>
                            <input
                              type="text"
                              value={editNome}
                              onChange={(e) => setEditNome(e.target.value)}
                              className={inputClasse}
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-gray-600">
                              Grupo muscular
                            </label>
                            <input
                              type="text"
                              value={editGrupoMuscular}
                              onChange={(e) =>
                                setEditGrupoMuscular(e.target.value)
                              }
                              className={inputClasse}
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-gray-600">
                              Nível
                            </label>
                            <select
                              value={editNivel}
                              onChange={(e) =>
                                setEditNivel(e.target.value as NivelExercicio)
                              }
                              className={inputClasse}
                            >
                              {NIVEIS.map((nv) => (
                                <option key={nv} value={nv}>
                                  {nv}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-semibold text-gray-600">
                            Passo a passo
                          </label>
                          <textarea
                            rows={3}
                            value={editPassoAPasso}
                            onChange={(e) => setEditPassoAPasso(e.target.value)}
                            className={inputClasse}
                          />
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-gray-600">
                              Descrição
                            </label>
                            <input
                              type="text"
                              value={editDescricao}
                              onChange={(e) => setEditDescricao(e.target.value)}
                              className={inputClasse}
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-gray-600">
                              URL do vídeo
                            </label>
                            <input
                              type="url"
                              value={editUrlVideo}
                              onChange={(e) => setEditUrlVideo(e.target.value)}
                              className={inputClasse}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-semibold text-gray-600">
                            Erros comuns
                          </label>
                          <textarea
                            rows={2}
                            value={editErrosComuns}
                            onChange={(e) => setEditErrosComuns(e.target.value)}
                            className={inputClasse}
                          />
                        </div>

                        <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700">
                          <input
                            type="checkbox"
                            checked={editAtivo}
                            onChange={(e) => setEditAtivo(e.target.checked)}
                            className="h-4 w-4 accent-brand"
                          />
                          Exercício ativo
                        </label>

                        <div className="flex flex-wrap gap-3 pt-1">
                          <button
                            type="button"
                            disabled={salvandoEdicao}
                            onClick={() => handleSalvarEdicao(item.id)}
                            className="cursor-pointer bg-brand px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#6d28d9] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {salvandoEdicao
                              ? "Salvando..."
                              : "Salvar alterações"}
                          </button>
                          <button
                            type="button"
                            disabled={salvandoEdicao}
                            onClick={() => setEditandoId(null)}
                            className="cursor-pointer border border-gray-300 bg-white px-4 py-2 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {item.descricao && (
                          <p className="mt-1.5 text-xs leading-5 text-gray-600">
                            {item.descricao}
                          </p>
                        )}
                        <p className="mt-1 text-xs leading-5 text-gray-500">
                          Execução: {item.passoAPasso}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            disabled={processandoId === item.id}
                            onClick={() => iniciarEdicao(item)}
                            className="cursor-pointer border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Editar
                          </button>

                          {confirmandoExclusao ? (
                            <>
                              <button
                                type="button"
                                disabled={processandoId === item.id}
                                onClick={() => handleExcluir(item.id)}
                                className="cursor-pointer bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {processandoId === item.id
                                  ? "Removendo..."
                                  : "Confirmar exclusão"}
                              </button>
                              <button
                                type="button"
                                disabled={processandoId === item.id}
                                onClick={() => setConfirmandoExclusaoId(null)}
                                className="cursor-pointer border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
                              >
                                Cancelar
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={processandoId === item.id}
                              onClick={() => setConfirmandoExclusaoId(item.id)}
                              className="cursor-pointer border border-red-300 bg-white px-3.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Excluir
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
