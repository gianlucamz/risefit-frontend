"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatarMoeda } from "@/data/aluno";
import {
  categorias,
  categoriaBancoParaId,
  categoriaIdParaBanco,
  type CategoriaId,
} from "@/data/produtos";
import {
  atualizarProdutoAPI,
  criarProdutoAPI,
  excluirProdutoAPI,
  obterProdutosAPI,
  type ProdutoAPI,
} from "@/services/api";

interface AdminProdutosProps {
  onTotalChange?: (total: number) => void;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

const inputClasse =
  "w-full border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-dark placeholder:text-gray-400 focus:border-brand focus:outline-none";

function resolverUrlImagemProduto(url?: string | null): string {
  const limpa = url?.trim() || "";
  if (!limpa) return "";
  if (
    limpa.startsWith("http://") ||
    limpa.startsWith("https://") ||
    limpa.startsWith("blob:") ||
    limpa.startsWith("data:")
  ) {
    return limpa;
  }
  if (limpa.startsWith("/")) {
    return `${API_BASE_URL}${limpa}`;
  }
  return `${API_BASE_URL}/${limpa}`;
}

function obterRotuloCategoria(valor?: string | null): string {
  const id = categoriaBancoParaId(valor);
  if (!id) return "Sem categoria";
  return categorias.find((c) => c.id === id)?.rotulo ?? "Sem categoria";
}

export default function AdminProdutos({ onTotalChange }: AdminProdutosProps) {
  const [produtos, setProdutos] = useState<ProdutoAPI[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);

  const [mensagem, setMensagem] = useState<{
    tipo: "sucesso" | "erro";
    texto: string;
  } | null>(null);

  // Formulário de criação
  const [nome, setNome] = useState("");
  const [categoria, setCategoria] = useState<CategoriaId>(categorias[0].id);
  const [preco, setPreco] = useState("");
  const [estoque, setEstoque] = useState("10");
  const [descricao, setDescricao] = useState("");
  const [arquivoImagem, setArquivoImagem] = useState<File | null>(null);
  const [previewImagemCriar, setPreviewImagemCriar] = useState("");
  const [criando, setCriando] = useState(false);

  // Edição inline
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [editNome, setEditNome] = useState("");
  const [editCategoria, setEditCategoria] = useState<CategoriaId>(
    categorias[0].id,
  );
  const [editPreco, setEditPreco] = useState("");
  const [editEstoque, setEditEstoque] = useState("0");
  const [editDescricao, setEditDescricao] = useState("");
  const [editUrlImagem, setEditUrlImagem] = useState("");
  const [editArquivoImagem, setEditArquivoImagem] = useState<File | null>(null);
  const [previewImagemEditar, setPreviewImagemEditar] = useState("");
  const [editAtivo, setEditAtivo] = useState(true);
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  // Confirmação de exclusão e processamento
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<
    number | null
  >(null);
  const [processandoId, setProcessandoId] = useState<number | null>(null);

  // Filtros
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<
    "TODOS" | "ATIVOS" | "INATIVOS"
  >("TODOS");

  useEffect(() => {
    return () => {
      if (previewImagemCriar.startsWith("blob:")) {
        URL.revokeObjectURL(previewImagemCriar);
      }
    };
  }, [previewImagemCriar]);

  useEffect(() => {
    return () => {
      if (previewImagemEditar.startsWith("blob:")) {
        URL.revokeObjectURL(previewImagemEditar);
      }
    };
  }, [previewImagemEditar]);

  const carregarLista = useCallback(async () => {
    const dados = await obterProdutosAPI(true);
    setProdutos(dados);
    onTotalChange?.(dados.length);
  }, [onTotalChange]);

  useEffect(() => {
    let ativo = true;

    obterProdutosAPI(true)
      .then((dados) => {
        if (!ativo) return;
        setProdutos(dados);
        onTotalChange?.(dados.length);
      })
      .catch((e) => {
        if (!ativo) return;
        setMensagem({
          tipo: "erro",
          texto: e instanceof Error ? e.message : "Erro ao carregar produtos.",
        });
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [onTotalChange]);

  function notificar(tipo: "sucesso" | "erro", texto: string) {
    setMensagem({ tipo, texto });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function limparArquivoCriar() {
    if (previewImagemCriar.startsWith("blob:")) {
      URL.revokeObjectURL(previewImagemCriar);
    }
    setArquivoImagem(null);
    setPreviewImagemCriar("");
  }

  function limparArquivoEditar() {
    if (previewImagemEditar.startsWith("blob:")) {
      URL.revokeObjectURL(previewImagemEditar);
    }
    setEditArquivoImagem(null);
    setPreviewImagemEditar("");
  }

  function handleSelecionarImagemCriar(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;

    if (!arquivo.type.startsWith("image/")) {
      notificar(
        "erro",
        "Selecione um arquivo de imagem válido (JPG, PNG, WEBP).",
      );
      return;
    }

    if (previewImagemCriar.startsWith("blob:")) {
      URL.revokeObjectURL(previewImagemCriar);
    }

    setArquivoImagem(arquivo);
    setPreviewImagemCriar(URL.createObjectURL(arquivo));
    setMensagem(null);
  }

  function handleSelecionarImagemEditar(
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;

    if (!arquivo.type.startsWith("image/")) {
      notificar(
        "erro",
        "Selecione um arquivo de imagem válido (JPG, PNG, WEBP).",
      );
      return;
    }

    if (previewImagemEditar.startsWith("blob:")) {
      URL.revokeObjectURL(previewImagemEditar);
    }

    setEditArquivoImagem(arquivo);
    setPreviewImagemEditar(URL.createObjectURL(arquivo));
    setMensagem(null);
  }

  async function handleAtualizar() {
    setAtualizando(true);
    setMensagem(null);
    try {
      await carregarLista();
    } catch (e) {
      notificar(
        "erro",
        e instanceof Error ? e.message : "Erro ao atualizar produtos.",
      );
    } finally {
      setAtualizando(false);
    }
  }

  async function handleCriar(e: React.FormEvent) {
    e.preventDefault();
    if (criando) return;

    const precoNumero = Number(String(preco).replace(",", "."));
    const estoqueNumero = Number(estoque);

    if (!Number.isFinite(precoNumero) || precoNumero <= 0) {
      notificar("erro", "Informe um preço válido maior que zero.");
      return;
    }

    if (!Number.isInteger(estoqueNumero) || estoqueNumero < 0) {
      notificar(
        "erro",
        "Informe um estoque válido (número inteiro igual ou maior que 0).",
      );
      return;
    }

    setCriando(true);
    setMensagem(null);

    try {
      const criado = await criarProdutoAPI({
        nome: nome.trim(),
        categoria: categoriaIdParaBanco(categoria),
        preco: precoNumero,
        estoque: estoqueNumero,
        ...(descricao.trim() ? { descricao: descricao.trim() } : {}),
        ...(arquivoImagem ? { arquivoImagem } : {}),
      });

      setNome("");
      setCategoria(categorias[0].id);
      setPreco("");
      setEstoque("10");
      setDescricao("");
      limparArquivoCriar();

      await carregarLista();
      notificar(
        "sucesso",
        `Produto "${criado.nome}" (#${criado.id}) cadastrado com sucesso!`,
      );
    } catch (e) {
      notificar(
        "erro",
        e instanceof Error ? e.message : "Não foi possível criar o produto.",
      );
    } finally {
      setCriando(false);
    }
  }

  function iniciarEdicao(item: ProdutoAPI) {
    limparArquivoEditar();
    const categoriaAtual = categoriaBancoParaId(item.categoria);
    setEditandoId(item.id);
    setEditNome(item.nome);
    setEditCategoria(categoriaAtual ?? categorias[0].id);
    setEditPreco(String(item.preco));
    setEditEstoque(String(item.estoque));
    setEditDescricao(item.descricao || "");
    setEditUrlImagem(item.urlImagem || "");
    setEditAtivo(Boolean(item.ativo));
    setConfirmandoExclusaoId(null);
    setMensagem(null);
  }

  async function handleSalvarEdicao(id: number) {
    if (salvandoEdicao) return;

    const precoNumero = Number(String(editPreco).replace(",", "."));
    const estoqueNumero = Number(editEstoque);

    if (!Number.isFinite(precoNumero) || precoNumero <= 0) {
      notificar("erro", "Informe um preço válido maior que zero.");
      return;
    }

    if (!Number.isInteger(estoqueNumero) || estoqueNumero < 0) {
      notificar(
        "erro",
        "Informe um estoque válido (número inteiro igual ou maior que 0).",
      );
      return;
    }

    setSalvandoEdicao(true);
    setMensagem(null);

    try {
      const categoriaBanco = categoriaIdParaBanco(editCategoria);
      const atualizado = await atualizarProdutoAPI(id, {
        nome: editNome.trim(),
        categoria: categoriaBanco,
        preco: precoNumero,
        estoque: estoqueNumero,
        descricao: editDescricao.trim() || null,
        urlImagem: editUrlImagem.trim() || null,
        ...(editArquivoImagem ? { arquivoImagem: editArquivoImagem } : {}),
        ativo: editAtivo,
      });

      limparArquivoEditar();
      setEditandoId(null);
      await carregarLista();

      const rotuloSalvo = obterRotuloCategoria(
        atualizado.categoria ?? categoriaBanco,
      );
      notificar(
        "sucesso",
        `Produto #${id} atualizado com sucesso! Categoria atual: ${rotuloSalvo}.`,
      );
    } catch (e) {
      notificar(
        "erro",
        e instanceof Error
          ? e.message
          : "Não foi possível atualizar o produto.",
      );
    } finally {
      setSalvandoEdicao(false);
    }
  }

  async function handleExcluir(id: number) {
    setProcessandoId(id);
    setMensagem(null);
    try {
      await excluirProdutoAPI(id);
      setConfirmandoExclusaoId(null);
      await carregarLista();
      notificar("sucesso", `Produto #${id} inativado/removido com sucesso.`);
    } catch (e) {
      notificar(
        "erro",
        e instanceof Error ? e.message : "Não foi possível excluir o produto.",
      );
    } finally {
      setProcessandoId(null);
    }
  }

  async function handleReativar(id: number) {
    setProcessandoId(id);
    setMensagem(null);
    try {
      await atualizarProdutoAPI(id, { ativo: true });
      await carregarLista();
      notificar("sucesso", `Produto #${id} reativado com sucesso!`);
    } catch (e) {
      notificar(
        "erro",
        e instanceof Error ? e.message : "Não foi possível reativar o produto.",
      );
    } finally {
      setProcessandoId(null);
    }
  }

  const ativos = produtos.filter((p) => p.ativo).length;
  const inativos = produtos.length - ativos;

  const listaFiltrada = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return produtos.filter((item) => {
      const bateStatus =
        filtroStatus === "TODOS" ||
        (filtroStatus === "ATIVOS" && item.ativo) ||
        (filtroStatus === "INATIVOS" && !item.ativo);

      const rotuloCategoria = obterRotuloCategoria(
        item.categoria,
      ).toLowerCase();
      const bateBusca =
        !termo ||
        String(item.id).includes(termo) ||
        item.nome.toLowerCase().includes(termo) ||
        rotuloCategoria.includes(termo) ||
        (item.categoria || "").toLowerCase().includes(termo) ||
        (item.descricao || "").toLowerCase().includes(termo);

      return bateStatus && bateBusca;
    });
  }, [produtos, busca, filtroStatus]);

  const previewCriarSrc = previewImagemCriar;
  const previewEditarSrc =
    previewImagemEditar || resolverUrlImagemProduto(editUrlImagem);

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-3 gap-4">
        <div className="border border-gray-200 p-4 sm:p-5">
          <p className="text-sm text-gray-500">Total</p>
          <p className="mt-2 text-3xl font-bold text-dark">{produtos.length}</p>
        </div>
        <div className="border border-gray-200 p-4 sm:p-5">
          <p className="text-sm text-gray-500">Ativos na loja</p>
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
            Adicionar produto
          </h2>
        </div>

        <form onSubmit={handleCriar} className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                Nome do produto *
              </label>
              <input
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Creatina Monohidratada 300g"
                className={inputClasse}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                Categoria *
              </label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value as CategoriaId)}
                className={inputClasse}
              >
                {categorias.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.rotulo}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                Preço (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={preco}
                onChange={(e) => setPreco(e.target.value)}
                placeholder="Ex: 89.90"
                className={inputClasse}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                Estoque inicial *
              </label>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={estoque}
                onChange={(e) => setEstoque(e.target.value)}
                placeholder="Ex: 15"
                className={inputClasse}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-600">
              Imagem do produto (opcional)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="cursor-pointer border border-gray-300 bg-white px-4 py-2.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50">
                Escolher imagem do computador
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleSelecionarImagemCriar}
                  className="sr-only"
                />
              </label>

              {arquivoImagem && (
                <span className="text-xs text-gray-600">
                  {arquivoImagem.name}
                </span>
              )}

              {arquivoImagem && (
                <button
                  type="button"
                  onClick={limparArquivoCriar}
                  className="cursor-pointer text-xs font-medium text-red-700 hover:underline"
                >
                  Remover imagem
                </button>
              )}
            </div>

            {previewCriarSrc && (
              <div className="mt-3 flex items-center gap-3">
                <Image
                  src={previewCriarSrc}
                  alt="Prévia da imagem do produto"
                  width={64}
                  height={64}
                  unoptimized
                  className="h-16 w-16 border border-gray-200 object-contain p-1"
                />
                <span className="text-xs text-gray-500">
                  Pré-visualização da imagem
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-600">
              Descrição (opcional)
            </label>
            <textarea
              rows={3}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Detalhes do produto, indicação de uso ou especificações..."
              className={inputClasse}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="submit"
              disabled={criando}
              className="cursor-pointer bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6d28d9] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {criando ? "Criando..." : "Adicionar produto"}
            </button>
            <Link
              href="/loja"
              className="text-sm font-medium text-brand hover:underline"
            >
              Ver loja pública →
            </Link>
          </div>
        </form>
      </section>

      <section className="border border-gray-200 bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:px-5">
          <h2 className="text-base font-semibold text-dark">
            Produtos cadastrados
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
            <div className="flex flex-wrap gap-2">
              {(["TODOS", "ATIVOS", "INATIVOS"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFiltroStatus(st)}
                  aria-pressed={filtroStatus === st}
                  className={`cursor-pointer border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    filtroStatus === st
                      ? "border-gray-800 bg-gray-800 text-white"
                      : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {st === "TODOS"
                    ? "Todos"
                    : st === "ATIVOS"
                      ? "Ativos"
                      : "Inativos"}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por ID, nome, categoria ou descrição..."
              aria-label="Buscar produtos"
              className={`${inputClasse} sm:max-w-80`}
            />
          </div>

          {carregando ? (
            <p className="py-6 text-sm text-gray-500">Carregando produtos...</p>
          ) : listaFiltrada.length === 0 ? (
            <p className="py-6 text-sm text-gray-500">
              Nenhum produto encontrado.
            </p>
          ) : (
            <div className="divide-y divide-gray-200">
              {listaFiltrada.map((item) => {
                const estaEditando = editandoId === item.id;
                const confirmandoExclusao = confirmandoExclusaoId === item.id;
                const srcItem = resolverUrlImagemProduto(item.urlImagem);
                const rotuloCat = obterRotuloCategoria(item.categoria);

                return (
                  <article key={item.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-3">
                        {srcItem ? (
                          <Image
                            src={srcItem}
                            alt={item.nome}
                            width={44}
                            height={44}
                            unoptimized
                            className="h-11 w-11 shrink-0 border border-gray-200 object-contain p-1"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-gray-200 bg-gray-50 text-xs font-bold text-gray-500">
                            #{item.id}
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-semibold text-dark">
                            #{item.id} • {item.nome}{" "}
                            <span className="font-normal text-gray-500">
                              — {formatarMoeda(Number(item.preco))} •{" "}
                              {rotuloCat} • Estoque: {item.estoque}
                            </span>
                          </p>
                        </div>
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
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                              Categoria
                            </label>
                            <select
                              value={editCategoria}
                              onChange={(e) =>
                                setEditCategoria(e.target.value as CategoriaId)
                              }
                              className={inputClasse}
                            >
                              {categorias.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                  {cat.rotulo}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-gray-600">
                              Preço (R$)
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
                              Estoque
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={editEstoque}
                              onChange={(e) => setEditEstoque(e.target.value)}
                              className={inputClasse}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-semibold text-gray-600">
                            Imagem do produto
                          </label>
                          <div className="flex flex-wrap items-center gap-3">
                            <label className="cursor-pointer border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50">
                              Escolher imagem do computador
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleSelecionarImagemEditar}
                                className="sr-only"
                              />
                            </label>

                            {editArquivoImagem && (
                              <span className="text-xs text-gray-600">
                                {editArquivoImagem.name}
                              </span>
                            )}

                            {(editArquivoImagem || editUrlImagem) && (
                              <button
                                type="button"
                                onClick={() => {
                                  limparArquivoEditar();
                                  setEditUrlImagem("");
                                }}
                                className="cursor-pointer text-xs font-medium text-red-700 hover:underline"
                              >
                                Remover imagem
                              </button>
                            )}
                          </div>

                          {previewEditarSrc && (
                            <div className="mt-2.5 flex items-center gap-3">
                              <Image
                                src={previewEditarSrc}
                                alt="Prévia do produto"
                                width={56}
                                height={56}
                                unoptimized
                                className="h-14 w-14 border border-gray-200 object-contain p-1"
                              />
                            </div>
                          )}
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
                          Produto ativo na loja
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
                            onClick={() => {
                              limparArquivoEditar();
                              setEditandoId(null);
                            }}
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

                          {item.ativo ? (
                            confirmandoExclusao ? (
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
                                onClick={() =>
                                  setConfirmandoExclusaoId(item.id)
                                }
                                className="cursor-pointer border border-red-300 bg-white px-3.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                Excluir
                              </button>
                            )
                          ) : (
                            <button
                              type="button"
                              disabled={processandoId === item.id}
                              onClick={() => handleReativar(item.id)}
                              className="cursor-pointer bg-brand px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#6d28d9] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {processandoId === item.id
                                ? "Reativando..."
                                : "Reativar"}
                            </button>
                          )}

                          {item.ativo && (
                            <Link
                              href={`/loja/${item.id}`}
                              className="ml-auto text-xs font-medium text-brand hover:underline"
                            >
                              Ver na loja →
                            </Link>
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
