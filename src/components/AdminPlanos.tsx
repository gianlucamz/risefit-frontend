"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatarMoeda } from "@/data/aluno";
import {
  atualizarPlanoAPI,
  criarPlanoAPI,
  excluirPlanoAPI,
  obterPlanosAPI,
  type PlanoDetalhes,
} from "@/services/api";

interface AdminPlanosProps {
  onTotalChange?: (total: number) => void;
}

const inputClasse =
  "w-full border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-dark placeholder:text-gray-400 focus:border-brand focus:outline-none";

export default function AdminPlanos({ onTotalChange }: AdminPlanosProps) {
  const [planos, setPlanos] = useState<PlanoDetalhes[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);

  const [mensagem, setMensagem] = useState<{
    tipo: "sucesso" | "erro";
    texto: string;
  } | null>(null);

  // Formulário de criação
  const [nome, setNome] = useState("");
  const [preco, setPreco] = useState("");
  const [duracaoMeses, setDuracaoMeses] = useState("1");
  const [descricao, setDescricao] = useState("");
  const [criando, setCriando] = useState(false);

  // Edição inline
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [editNome, setEditNome] = useState("");
  const [editPreco, setEditPreco] = useState("");
  const [editDuracaoMeses, setEditDuracaoMeses] = useState("1");
  const [editDescricao, setEditDescricao] = useState("");
  const [editAtivo, setEditAtivo] = useState(true);
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  // Confirmação de exclusão e processamento
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<
    number | null
  >(null);
  const [processandoId, setProcessandoId] = useState<number | null>(null);

  // Filtros
  const [busca, setBusca] = useState("");

  const carregarLista = useCallback(async () => {
    const dados = await obterPlanosAPI();
    setPlanos(dados);
    onTotalChange?.(dados.length);
  }, [onTotalChange]);

  useEffect(() => {
    let ativo = true;

    obterPlanosAPI()
      .then((dados) => {
        if (!ativo) return;
        setPlanos(dados);
        onTotalChange?.(dados.length);
      })
      .catch((e) => {
        if (!ativo) return;
        setMensagem({
          tipo: "erro",
          texto: e instanceof Error ? e.message : "Erro ao carregar planos.",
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
        texto: e instanceof Error ? e.message : "Erro ao atualizar planos.",
      });
    } finally {
      setAtualizando(false);
    }
  }

  async function handleCriar(e: React.FormEvent) {
    e.preventDefault();
    if (criando) return;

    const precoNumero = Number(String(preco).replace(",", "."));
    const duracaoNumero = Number(duracaoMeses);

    if (!Number.isFinite(precoNumero) || precoNumero <= 0) {
      setMensagem({
        tipo: "erro",
        texto: "Informe um valor mensal válido maior que zero.",
      });
      return;
    }

    if (!Number.isInteger(duracaoNumero) || duracaoNumero <= 0) {
      setMensagem({
        tipo: "erro",
        texto:
          "Informe uma duração em meses válida (número inteiro maior que 0).",
      });
      return;
    }

    setCriando(true);
    setMensagem(null);

    try {
      const criado = await criarPlanoAPI({
        nome: nome.trim(),
        preco: precoNumero,
        duracaoMeses: duracaoNumero,
        ...(descricao.trim() ? { descricao: descricao.trim() } : {}),
      });

      setNome("");
      setPreco("");
      setDuracaoMeses("1");
      setDescricao("");

      await carregarLista();
      setMensagem({
        tipo: "sucesso",
        texto: `Plano "${criado.nome}" (#${criado.id}) criado com sucesso!`,
      });
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto:
          e instanceof Error ? e.message : "Não foi possível criar o plano.",
      });
    } finally {
      setCriando(false);
    }
  }

  function iniciarEdicao(item: PlanoDetalhes) {
    setEditandoId(item.id);
    setEditNome(item.nome);
    setEditPreco(String(item.preco));
    setEditDuracaoMeses(String(item.duracaoMeses));
    setEditDescricao(item.descricao || "");
    setEditAtivo(Boolean(item.ativo));
    setConfirmandoExclusaoId(null);
    setMensagem(null);
  }

  async function handleSalvarEdicao(id: number) {
    if (salvandoEdicao) return;

    const precoNumero = Number(String(editPreco).replace(",", "."));
    const duracaoNumero = Number(editDuracaoMeses);

    if (!Number.isFinite(precoNumero) || precoNumero <= 0) {
      setMensagem({
        tipo: "erro",
        texto: "Informe um valor mensal válido maior que zero.",
      });
      return;
    }

    if (!Number.isInteger(duracaoNumero) || duracaoNumero <= 0) {
      setMensagem({
        tipo: "erro",
        texto:
          "Informe uma duração em meses válida (número inteiro maior que 0).",
      });
      return;
    }

    setSalvandoEdicao(true);
    setMensagem(null);

    try {
      await atualizarPlanoAPI(id, {
        nome: editNome.trim(),
        preco: precoNumero,
        duracaoMeses: duracaoNumero,
        descricao: editDescricao.trim() || null,
        ativo: editAtivo,
      });

      setEditandoId(null);
      await carregarLista();
      setMensagem({
        tipo: "sucesso",
        texto: `Plano #${id} atualizado com sucesso!`,
      });
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto:
          e instanceof Error
            ? e.message
            : "Não foi possível atualizar o plano.",
      });
    } finally {
      setSalvandoEdicao(false);
    }
  }

  async function handleExcluir(id: number) {
    setProcessandoId(id);
    setMensagem(null);
    try {
      await excluirPlanoAPI(id);
      setConfirmandoExclusaoId(null);
      await carregarLista();
      setMensagem({
        tipo: "sucesso",
        texto: `Plano #${id} removido/inativado com sucesso.`,
      });
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto:
          e instanceof Error ? e.message : "Não foi possível excluir o plano.",
      });
    } finally {
      setProcessandoId(null);
    }
  }

  const planosAtivos = planos.filter((p) => p.ativo).length;
  const planosInativos = planos.length - planosAtivos;

  const listaFiltrada = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return planos;
    return planos.filter(
      (item) =>
        String(item.id).includes(termo) ||
        item.nome.toLowerCase().includes(termo) ||
        (item.descricao || "").toLowerCase().includes(termo),
    );
  }, [planos, busca]);

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-3 gap-4">
        <div className="border border-gray-200 p-4 sm:p-5">
          <p className="text-sm text-gray-500">Total</p>
          <p className="mt-2 text-3xl font-bold text-dark">{planos.length}</p>
        </div>
        <div className="border border-gray-200 p-4 sm:p-5">
          <p className="text-sm text-gray-500">Ativos</p>
          <p className="mt-2 text-3xl font-bold text-dark">{planosAtivos}</p>
        </div>
        <div className="border border-gray-200 p-4 sm:p-5">
          <p className="text-sm text-gray-500">Inativos</p>
          <p className="mt-2 text-3xl font-bold text-dark">{planosInativos}</p>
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
          <h2 className="text-base font-semibold text-dark">Adicionar plano</h2>
        </div>

        <form onSubmit={handleCriar} className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                Nome do plano *
              </label>
              <input
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Rise Start"
                className={inputClasse}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                Valor mensal (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={preco}
                onChange={(e) => setPreco(e.target.value)}
                placeholder="Ex: 119.90"
                className={inputClasse}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                Duração (meses) *
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={duracaoMeses}
                onChange={(e) => setDuracaoMeses(e.target.value)}
                placeholder="Ex: 1"
                className={inputClasse}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-600">
              Descrição (opcional)
            </label>
            <textarea
              rows={3}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Descreva os benefícios e condições do plano..."
              className={inputClasse}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="submit"
              disabled={criando}
              className="cursor-pointer bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6d28d9] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {criando ? "Criando..." : "Adicionar plano"}
            </button>
          </div>
        </form>
      </section>

      <section className="border border-gray-200 bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:px-5">
          <h2 className="text-base font-semibold text-dark">
            Planos cadastrados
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
              placeholder="Buscar plano por ID, nome ou descrição..."
              aria-label="Buscar planos"
              className={`${inputClasse} lg:max-w-80`}
            />
          </div>

          {carregando ? (
            <p className="py-6 text-sm text-gray-500">Carregando planos...</p>
          ) : listaFiltrada.length === 0 ? (
            <p className="py-6 text-sm text-gray-500">
              Nenhum plano encontrado.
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
                            • {formatarMoeda(Number(item.preco))}/mês •{" "}
                            {item.duracaoMeses}{" "}
                            {item.duracaoMeses === 1 ? "mês" : "meses"}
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
                              Valor mensal (R$)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              value={editPreco}
                              onChange={(e) => setEditPreco(e.target.value)}
                              className={inputClasse}
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-gray-600">
                              Duração (meses)
                            </label>
                            <input
                              type="number"
                              min="1"
                              step="1"
                              value={editDuracaoMeses}
                              onChange={(e) =>
                                setEditDuracaoMeses(e.target.value)
                              }
                              className={inputClasse}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-semibold text-gray-600">
                            Descrição
                          </label>
                          <textarea
                            rows={3}
                            value={editDescricao}
                            onChange={(e) => setEditDescricao(e.target.value)}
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
                          Plano ativo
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
                          <p className="mt-1.5 text-xs leading-5 text-gray-500">
                            {item.descricao}
                          </p>
                        )}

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
