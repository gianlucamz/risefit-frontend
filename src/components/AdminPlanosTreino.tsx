"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  criarPlanoTreinoAPI,
  excluirPlanoTreinoAPI,
  obterExerciciosAPI,
  obterPlanosTreinoAPI,
  obterUsuariosAPI,
  type ExercicioAPI,
  type ItemPlanoTreinoPayload,
  type PlanoTreinoAPI,
  type UsuarioResumoAPI,
} from "@/services/api";

interface AdminPlanosTreinoProps {
  onTotalChange?: (total: number) => void;
}

const inputClasse =
  "w-full border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-dark placeholder:text-gray-400 focus:border-brand focus:outline-none";

interface ItemRascunho extends ItemPlanoTreinoPayload {
  nomeExercicio: string;
  grupoMuscular: string;
}

export default function AdminPlanosTreino({
  onTotalChange,
}: AdminPlanosTreinoProps) {
  const [usuarios, setUsuarios] = useState<UsuarioResumoAPI[]>([]);
  const [exercicios, setExercicios] = useState<ExercicioAPI[]>([]);
  const [planosTreino, setPlanosTreino] = useState<PlanoTreinoAPI[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);

  const [mensagem, setMensagem] = useState<{
    tipo: "sucesso" | "erro";
    texto: string;
  } | null>(null);

  // Formulário de plano de treino
  const [usuarioId, setUsuarioId] = useState("");
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [itens, setItens] = useState<ItemRascunho[]>([]);

  // Seleção de exercício para adicionar ao plano
  const [exercicioSelecionadoId, setExercicioSelecionadoId] = useState("");
  const [series, setSeries] = useState("3");
  const [repeticoes, setRepeticoes] = useState("8 a 12");
  const [carga, setCarga] = useState("");
  const [descansoSeg, setDescansoSeg] = useState("60");
  const [observacoes, setObservacoes] = useState("");

  const [criando, setCriando] = useState(false);
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<
    number | null
  >(null);
  const [processandoId, setProcessandoId] = useState<number | null>(null);
  const [busca, setBusca] = useState("");

  const carregarTudo = useCallback(async () => {
    const [listaUsuarios, listaExercicios, listaPlanos] = await Promise.all([
      obterUsuariosAPI().catch(() => []),
      obterExerciciosAPI().catch(() => []),
      obterPlanosTreinoAPI().catch(() => []),
    ]);
    setUsuarios(listaUsuarios);
    setExercicios(listaExercicios);
    setPlanosTreino(listaPlanos);
    onTotalChange?.(listaPlanos.length);
  }, [onTotalChange]);

  useEffect(() => {
    let ativo = true;

    Promise.all([
      obterUsuariosAPI().catch(() => []),
      obterExerciciosAPI().catch(() => []),
      obterPlanosTreinoAPI().catch(() => []),
    ])
      .then(([listaUsuarios, listaExercicios, listaPlanos]) => {
        if (!ativo) return;
        setUsuarios(listaUsuarios);
        setExercicios(listaExercicios);
        setPlanosTreino(listaPlanos);
        onTotalChange?.(listaPlanos.length);
      })
      .catch((e) => {
        if (!ativo) return;
        setMensagem({
          tipo: "erro",
          texto:
            e instanceof Error
              ? e.message
              : "Erro ao carregar planos de treino.",
        });
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [onTotalChange]);

  function handleAdicionarExercicio() {
    const exId = Number(exercicioSelecionadoId);
    const encontrado = exercicios.find((ex) => ex.id === exId);
    if (!encontrado) {
      setMensagem({
        tipo: "erro",
        texto: "Selecione um exercício cadastrado para adicionar ao plano.",
      });
      return;
    }

    const seriesNum = Number(series);
    if (!Number.isInteger(seriesNum) || seriesNum <= 0) {
      setMensagem({
        tipo: "erro",
        texto: "Informe um número de séries válido (maior que 0).",
      });
      return;
    }

    if (!repeticoes.trim()) {
      setMensagem({
        tipo: "erro",
        texto: "Informe as repetições do exercício.",
      });
      return;
    }

    const descansoNum = Number(descansoSeg);

    setItens((prev) => [
      ...prev,
      {
        exercicioId: encontrado.id,
        nomeExercicio: encontrado.nome,
        grupoMuscular: encontrado.grupoMuscular,
        ordem: prev.length + 1,
        series: seriesNum,
        repeticoes: repeticoes.trim(),
        ...(carga.trim() ? { carga: carga.trim() } : {}),
        ...(Number.isInteger(descansoNum) && descansoNum >= 0
          ? { descansoSeg: descansoNum }
          : {}),
        ...(observacoes.trim() ? { observacoes: observacoes.trim() } : {}),
      },
    ]);

    setExercicioSelecionadoId("");
    setCarga("");
    setObservacoes("");
    setMensagem(null);
  }

  function handleRemoverItem(indice: number) {
    setItens((prev) =>
      prev
        .filter((_, i) => i !== indice)
        .map((item, idx) => ({ ...item, ordem: idx + 1 })),
    );
  }

  async function handleCriarPlano(e: React.FormEvent) {
    e.preventDefault();
    if (criando) return;

    const uid = Number(usuarioId);
    if (!Number.isInteger(uid) || uid <= 0) {
      setMensagem({
        tipo: "erro",
        texto: "Selecione o usuário que receberá o plano de treino.",
      });
      return;
    }

    if (itens.length === 0) {
      setMensagem({
        tipo: "erro",
        texto: "Adicione pelo menos um exercício ao plano de treino.",
      });
      return;
    }

    setCriando(true);
    setMensagem(null);

    try {
      const criado = await criarPlanoTreinoAPI({
        usuarioId: uid,
        nome: nome.trim(),
        ...(descricao.trim() ? { descricao: descricao.trim() } : {}),
        exercicios: itens.map((item, idx) => ({
          exercicioId: item.exercicioId,
          ordem: idx + 1,
          series: item.series,
          repeticoes: item.repeticoes,
          ...(item.carga ? { carga: item.carga } : {}),
          ...(item.descansoSeg !== undefined
            ? { descansoSeg: item.descansoSeg }
            : {}),
          ...(item.observacoes ? { observacoes: item.observacoes } : {}),
        })),
      });

      setUsuarioId("");
      setNome("");
      setDescricao("");
      setItens([]);

      await carregarTudo();
      setMensagem({
        tipo: "sucesso",
        texto: `Plano de treino "${criado.nome}" (#${criado.id}) atribuído ao usuário #${uid} com sucesso!`,
      });
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto:
          e instanceof Error
            ? e.message
            : "Não foi possível salvar o plano de treino.",
      });
    } finally {
      setCriando(false);
    }
  }

  async function handleExcluirPlano(id: number) {
    setProcessandoId(id);
    setMensagem(null);
    try {
      await excluirPlanoTreinoAPI(id);
      setConfirmandoExclusaoId(null);
      await carregarTudo();
      setMensagem({
        tipo: "sucesso",
        texto: `Plano de treino #${id} removido com sucesso.`,
      });
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto:
          e instanceof Error
            ? e.message
            : "Não foi possível remover o plano de treino.",
      });
    } finally {
      setProcessandoId(null);
    }
  }

  async function handleAtualizar() {
    setAtualizando(true);
    setMensagem(null);
    try {
      await carregarTudo();
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto:
          e instanceof Error
            ? e.message
            : "Erro ao atualizar planos de treino.",
      });
    } finally {
      setAtualizando(false);
    }
  }

  const listaFiltrada = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return planosTreino;
    return planosTreino.filter(
      (p) =>
        String(p.id).includes(termo) ||
        String(p.usuarioId).includes(termo) ||
        p.nome.toLowerCase().includes(termo) ||
        (p.usuario?.nome || "").toLowerCase().includes(termo) ||
        (p.usuario?.email || "").toLowerCase().includes(termo),
    );
  }, [planosTreino, busca]);

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-2 gap-4">
        <div className="border border-gray-200 p-4 sm:p-5">
          <p className="text-sm text-gray-500">Planos de treino</p>
          <p className="mt-2 text-3xl font-bold text-dark">
            {planosTreino.length}
          </p>
        </div>
        <div className="border border-gray-200 p-4 sm:p-5">
          <p className="text-sm text-gray-500">Exercícios disponíveis</p>
          <p className="mt-2 text-3xl font-bold text-dark">
            {exercicios.length}
          </p>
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
            Atribuir plano de treino a usuário
          </h2>
        </div>

        <form onSubmit={handleCriarPlano} className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                Usuário *
              </label>
              <select
                required
                value={usuarioId}
                onChange={(e) => setUsuarioId(e.target.value)}
                className={inputClasse}
              >
                <option value="">Selecione um usuário...</option>
                {usuarios.map((u) => (
                  <option key={u.id} value={u.id}>
                    #{u.id} • {u.nome} ({u.email})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                Nome do plano de treino *
              </label>
              <input
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Treino A - Superior"
                className={inputClasse}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-600">
              Descrição (opcional)
            </label>
            <input
              type="text"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Objetivo ou observações gerais do plano"
              className={inputClasse}
            />
          </div>

          <div className="space-y-3 border border-gray-200 bg-gray-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-600">
              Adicionar exercício ao plano
            </p>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Exercício
                </label>
                <select
                  value={exercicioSelecionadoId}
                  onChange={(e) => setExercicioSelecionadoId(e.target.value)}
                  className={inputClasse}
                >
                  <option value="">Selecione um exercício...</option>
                  {exercicios.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      #{ex.id} • {ex.nome} ({ex.grupoMuscular})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Séries
                </label>
                <input
                  type="number"
                  min="1"
                  value={series}
                  onChange={(e) => setSeries(e.target.value)}
                  className={inputClasse}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Repetições
                </label>
                <input
                  type="text"
                  value={repeticoes}
                  onChange={(e) => setRepeticoes(e.target.value)}
                  placeholder="Ex: 8 a 12"
                  className={inputClasse}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Carga (opcional)
                </label>
                <input
                  type="text"
                  value={carga}
                  onChange={(e) => setCarga(e.target.value)}
                  placeholder="Ex: 20kg"
                  className={inputClasse}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Descanso (seg)
                </label>
                <input
                  type="number"
                  min="0"
                  value={descansoSeg}
                  onChange={(e) => setDescansoSeg(e.target.value)}
                  className={inputClasse}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Observação do exercício (opcional)
                </label>
                <input
                  type="text"
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Ex: Cadência controlada na descida"
                  className={inputClasse}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleAdicionarExercicio}
              className="cursor-pointer border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-100"
            >
              + Incluir exercício na lista
            </button>

            {itens.length > 0 && (
              <div className="divide-y divide-gray-200 border border-gray-200 bg-white">
                {itens.map((item, idx) => (
                  <div
                    key={`${item.exercicioId}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-dark">
                        {idx + 1}. {item.nomeExercicio}
                      </span>{" "}
                      <span className="text-gray-500">
                        ({item.grupoMuscular}) • {item.series} séries ×{" "}
                        {item.repeticoes}
                        {item.carga ? ` • ${item.carga}` : ""}
                        {item.descansoSeg !== undefined
                          ? ` • ${item.descansoSeg}s`
                          : ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoverItem(idx)}
                      className="cursor-pointer font-semibold text-red-700 hover:underline"
                    >
                      Remover
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={criando}
              className="cursor-pointer bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6d28d9] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {criando ? "Salvando..." : "Salvar plano de treino"}
            </button>
          </div>
        </form>
      </section>

      <section className="border border-gray-200 bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:px-5">
          <h2 className="text-base font-semibold text-dark">
            Planos de treino cadastrados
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
          <div className="mb-5">
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por plano, ID ou usuário..."
              aria-label="Buscar planos de treino"
              className={`${inputClasse} lg:max-w-80`}
            />
          </div>

          {carregando ? (
            <p className="py-6 text-sm text-gray-500">
              Carregando planos de treino...
            </p>
          ) : listaFiltrada.length === 0 ? (
            <p className="py-6 text-sm text-gray-500">
              Nenhum plano de treino encontrado.
            </p>
          ) : (
            <div className="divide-y divide-gray-200">
              {listaFiltrada.map((plano) => {
                const confirmandoExclusao = confirmandoExclusaoId === plano.id;
                const listaEx = plano.exercicios ?? [];

                return (
                  <article key={plano.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-sm font-semibold text-dark">
                          #{plano.id} • {plano.nome}{" "}
                          <span className="font-normal text-gray-500">
                            — Usuário:{" "}
                            {plano.usuario?.nome ||
                              `Usuário #${plano.usuarioId}`}
                          </span>
                        </p>
                        {plano.descricao && (
                          <p className="mt-1 text-xs text-gray-500">
                            {plano.descricao}
                          </p>
                        )}
                      </div>

                      <span
                        className={`text-xs font-semibold ${
                          plano.ativo ? "text-emerald-700" : "text-amber-700"
                        }`}
                      >
                        {plano.ativo ? "ATIVO" : "INATIVO"}
                      </span>
                    </div>

                    {listaEx.length > 0 && (
                      <ul className="mt-2.5 space-y-1 pl-4 text-xs text-gray-600 list-disc">
                        {listaEx.map((item) => (
                          <li key={item.id}>
                            {item.exercicio?.nome ||
                              `Exercício #${item.exercicioId}`}{" "}
                            — {item.series} séries × {item.repeticoes}
                            {item.carga ? ` (${item.carga})` : ""}
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      {confirmandoExclusao ? (
                        <>
                          <button
                            type="button"
                            disabled={processandoId === plano.id}
                            onClick={() => handleExcluirPlano(plano.id)}
                            className="cursor-pointer bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {processandoId === plano.id
                              ? "Removendo..."
                              : "Confirmar exclusão"}
                          </button>
                          <button
                            type="button"
                            disabled={processandoId === plano.id}
                            onClick={() => setConfirmandoExclusaoId(null)}
                            className="cursor-pointer border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
                          >
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={processandoId === plano.id}
                          onClick={() => setConfirmandoExclusaoId(plano.id)}
                          className="cursor-pointer border border-red-300 bg-white px-3.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Excluir
                        </button>
                      )}
                    </div>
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