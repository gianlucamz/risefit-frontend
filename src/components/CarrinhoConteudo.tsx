"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  mapearProdutoAPI,
  produtos as produtosEstaticos,
  type Produto,
} from "@/data/produtos";
import { useCarrinho } from "@/lib/carrinho";
import { useUsuarioLogado } from "@/lib/sessao";
import { formatarMoeda } from "@/data/aluno";
import { obterProdutosAPI, processarCheckoutAPI } from "@/services/api";
import {
  Botao,
  BotaoLink,
  Cartao,
  Divisor,
  IconeCarrinho,
  LinhaInfo,
  LinkSeta,
  PainelEstado,
} from "./PainelUI";

function mascararCep(valor: string) {
  const d = valor.replace(/\D/g, "").slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

export default function CarrinhoConteudo() {
  const usuario = useUsuarioLogado();
  const { itens, alterarQuantidade, remover } = useCarrinho();
  const [catalogo, setCatalogo] = useState<Produto[]>(produtosEstaticos);
  const [cep, setCep] = useState("");
  const [erroCep, setErroCep] = useState("");
  const [cepConsultado, setCepConsultado] = useState("");
  const [enviandoPedido, setEnviandoPedido] = useState(false);
  const [erroPedido, setErroPedido] = useState<string | null>(null);
  const [pedidoConcluidoId, setPedidoConcluidoId] = useState<number | null>(
    null,
  );

  useEffect(() => {
    let cancelado = false;

    async function carregarCatalogo() {
      try {
        const lista = await obterProdutosAPI(false);
        if (!cancelado && lista.length > 0) {
          setCatalogo(lista.map(mapearProdutoAPI));
        }
      } catch {
        // Mantém fallback estático se a API estiver indisponível
      }
    }

    void carregarCatalogo();

    return () => {
      cancelado = true;
    };
  }, []);

  const linhas = itens
    .map((item) => ({
      ...item,
      produto: catalogo.find((p) => p.id === item.id),
    }))
    .filter((l): l is typeof l & { produto: Produto } => Boolean(l.produto));

  const quantidadeTotal = linhas.reduce((s, l) => s + l.quantidade, 0);
  const subtotal = linhas.reduce(
    (s, l) => s + l.quantidade * l.produto.preco,
    0,
  );

  if (pedidoConcluidoId !== null && linhas.length === 0) {
    return (
      <div className="mx-auto max-w-xl">
        <PainelEstado
          icone={<IconeCarrinho />}
          titulo="Pedido realizado com sucesso"
          descricao={`Seu pedido #${pedidoConcluidoId} foi registrado na RiseFit e o estoque foi atualizado.`}
        >
          <BotaoLink href="/loja" larguraTotal>
            Continuar comprando na Loja
          </BotaoLink>
        </PainelEstado>
      </div>
    );
  }

  if (linhas.length === 0) {
    return (
      <div className="mx-auto max-w-xl">
        <PainelEstado
          icone={<IconeCarrinho />}
          titulo="Seu carrinho está vazio"
          descricao="Você ainda não adicionou produtos. Explore a loja para escolher o que procura."
        >
          <BotaoLink href="/loja" larguraTotal>
            Explorar Loja RiseFit
          </BotaoLink>
        </PainelEstado>
      </div>
    );
  }

  function calcularFrete(evento: React.FormEvent) {
    evento.preventDefault();
    if (cep.replace(/\D/g, "").length !== 8) {
      setErroCep("Informe um CEP com 8 números.");
      setCepConsultado("");
      return;
    }
    setErroCep("");
    setCepConsultado(cep);
  }

  async function finalizarPedido() {
    setErroPedido(null);

    const usuarioId = Number(usuario?.id);
    if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) {
      setErroPedido("Faça login na sua conta RiseFit para finalizar o pedido.");
      return;
    }

    setEnviandoPedido(true);
    try {
      const pedido = await processarCheckoutAPI({
        usuarioId,
        itens: linhas.map(({ produto, quantidade }) => ({
          produtoId: produto.id,
          quantidade,
        })),
      });

      for (const linha of linhas) {
        remover(linha.produto.id);
      }

      setPedidoConcluidoId(
        typeof pedido?.id === "number" ? pedido.id : Number(pedido?.id) || 0,
      );
    } catch (err) {
      setErroPedido(
        err instanceof Error
          ? err.message
          : "Não foi possível concluir o pedido.",
      );
    } finally {
      setEnviandoPedido(false);
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1.7fr_1fr]">
      <div className="space-y-6">
        <Cartao titulo="Produtos selecionados">
          <ul className="divide-y divide-gray-200 border-b border-gray-200">
            {linhas.map(({ produto, quantidade }) => {
              const limiteEstoque =
                typeof produto.estoque === "number" ? produto.estoque : null;
              const atingiuMaximo =
                limiteEstoque !== null && quantidade >= limiteEstoque;

              return (
                <li key={produto.id} className="flex gap-5 py-4 first:pt-0">
                  <div className="relative flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-50 text-brand/40">
                    {produto.imagem ? (
                      <Image
                        src={produto.imagem}
                        alt=""
                        fill
                        sizes="80px"
                        className="object-contain p-1"
                      />
                    ) : (
                      <svg
                        width="36"
                        height="36"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        aria-hidden="true"
                      >
                        <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />
                      </svg>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-dark">{produto.nome}</p>
                    {produto.detalhe && (
                      <p className="mt-1 text-sm text-gray-500">
                        {produto.detalhe}
                      </p>
                    )}
                    <p className="mt-1 font-semibold text-dark">
                      {formatarMoeda(produto.preco)}
                    </p>
                    <div className="mt-1 flex items-center gap-4 text-sm max-sm:-ml-25 max-sm:mt-4 max-sm:justify-between">
                      <div
                        className="flex items-center gap-1 max-sm:rounded-md max-sm:border max-sm:border-gray-300 max-sm:px-1"
                        role="group"
                        aria-label={`Quantidade de ${produto.nome}`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            alterarQuantidade(produto.id, quantidade - 1)
                          }
                          aria-label="Diminuir quantidade"
                          className="h-7 w-7 cursor-pointer rounded hover:bg-gray-100"
                        >
                          −
                        </button>
                        <span className="w-6 text-center" aria-live="polite">
                          {quantidade}
                        </span>
                        <button
                          type="button"
                          disabled={atingiuMaximo}
                          onClick={() =>
                            alterarQuantidade(produto.id, quantidade + 1)
                          }
                          aria-label="Aumentar quantidade"
                          className="h-7 w-7 cursor-pointer rounded hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => remover(produto.id)}
                        className="cursor-pointer font-medium text-brand hover:underline"
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-4">
            <LinkSeta href="/loja">Continuar comprando</LinkSeta>
          </div>
        </Cartao>

        <Cartao titulo="Calcular frete">
          <form onSubmit={calcularFrete} noValidate>
            <label
              htmlFor="cep-entrega"
              className="mb-2 block text-sm font-semibold text-dark"
            >
              CEP de entrega
            </label>
            <div className="flex flex-col gap-5 sm:flex-row sm:gap-3">
              <input
                id="cep-entrega"
                inputMode="numeric"
                autoComplete="postal-code"
                placeholder="00000-000"
                value={cep}
                onChange={(e) => setCep(mascararCep(e.target.value))}
                aria-invalid={Boolean(erroCep)}
                aria-describedby="cep-entrega-dica"
                className={`h-12 w-full min-w-0 rounded-md border sm:flex-1 bg-white px-4 text-dark placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 ${
                  erroCep
                    ? "border-red-500"
                    : "border-gray-300 focus:border-brand"
                }`}
              />
              <Botao type="submit">Calcular</Botao>
            </div>
            <p
              id="cep-entrega-dica"
              className={`mt-3 text-xs ${erroCep ? "text-red-600" : "text-gray-500"}`}
              role="status"
            >
              {erroCep ||
                (cepConsultado
                  ? `CEP ${cepConsultado}: frete e prazo serão confirmados pela equipe.`
                  : "Frete e prazo de entrega: a confirmar após a consulta.")}
            </p>
          </form>
        </Cartao>
      </div>

      <div className="space-y-4">
        <Cartao titulo="Resumo da compra">
          <dl>
            <LinhaInfo
              rotulo={`Produtos (${quantidadeTotal} ${quantidadeTotal === 1 ? "item" : "itens"})`}
              valor={formatarMoeda(subtotal)}
            />
            <LinhaInfo rotulo="Frete" valor="A confirmar" />
          </dl>
          <Divisor />
          <dl>
            <LinhaInfo
              rotulo="Subtotal dos produtos"
              valor={formatarMoeda(subtotal)}
            />
            <LinhaInfo rotulo="Total com frete" valor="A confirmar" />
          </dl>
          <p className="mt-3 text-xs text-gray-500">
            Compra de produtos da Loja RiseFit, separada da assinatura da
            academia.
          </p>
        </Cartao>

        <Botao larguraTotal disabled={enviandoPedido} onClick={finalizarPedido}>
          {enviandoPedido ? "Finalizando pedido..." : "Finalizar pedido"}
        </Botao>

        {erroPedido && (
          <div role="alert" className="text-center text-xs text-red-600">
            <p>{erroPedido}</p>
            {!usuario?.id && (
              <Link
                href="/login"
                className="mt-1 inline-block font-semibold text-brand hover:underline"
              >
                Ir para login
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
