# Auditoria da entrega local

## Referência e comparação

O projeto implementa a experiência descrita no documento *Try the Look — Runway*. A URL MotionSites devolveu a galeria geral no Chrome. A comparação visual usou as capturas fornecidas para avaliar o palco, o painel e o popup. A diferença de maior impacto visual é o styling das seis figuras em adidas Originals. A composição mantém palco branco, cabeçalho de 88/68 px, painel desktop de 380 px, recortes em transparência, sombras de contacto e profundidade lateral.

O manifesto contém 18 posições de produto, 17 SKUs oficiais e as respetivas fotos de catálogo. Os looks 04 e 05 partilham as calças Firebird KD1415. O vestuário dos modelos foi gerado ou editado por IA a partir de referências oficiais, pelo que pequenos detalhes de confeção podem diferir das fotografias de produto. As imagens de catálogo são a referência para cada peça. O preço apresentado é o valor de referência observado na consulta indicada no manifesto. Os tamanhos são preferências de styling e a disponibilidade é consultável na página oficial de cada peça.

Cada figura tem duas versões WebP com canal alfa, a 640 e 1080 px, com dimensões fixas e deteção de altura das solas. Os dois PNGs iniciais foram mantidos como materiais de origem. O catálogo, o Trefoil e os recursos de execução são locais. A interface identifica o projeto como conceito editorial não oficial.

## Resultados no navegador

| Verificação | Resultado |
| --- | --- |
| Chrome e WebKit a 1440×900 e 1920×1080 | PASS para cabeçalho, painel, 12 instâncias, seis looks, teclado e popup |
| Chrome e WebKit a 390×844 e 375×812 | PASS para seis looks, painel horizontal, folha inferior, popup e sacola em emulação móvel |
| Hotspots | PASS para 18 posições com realce da linha correspondente nos quatro tamanhos |
| Reprodução e movimento | PASS para autoplay de 5 s, drag desktop, FLIP de 950 ms e movimento reduzido em Chrome e WebKit |
| Gestos, cursor e trackpad | PASS para swipe tátil nos dois sentidos, scroll vertical, cursor Drag/View e roda horizontal no Chrome |
| Conjuntos | PASS para os seis conjuntos de três peças, com tamanho escolhido e subtotal sem desconto de bundle; fluxo também testado no telemóvel emulado |
| Sacola | PASS para adição, persistência após recarregar, quantidade, remoção e exportação em Chrome e WebKit |
| Integridade | PASS para consola e recursos HTTP locais durante os cenários automatizados |
| Larguras | PASS sem overflow horizontal em 320, 375, 749, 750, 1024, 1440, 1920 e 2560 px no Chrome |
| Equipamentos físicos e FPS | Sem medição dedicada; os testes mobile foram realizados por emulação |

Durante a verificação em WebKit, o Escape após selecionar um hotspot não fechava o popup quando o navegador transferia o foco para fora da secção. O tratamento passou a ouvir o teclado ao nível do documento, preservando a prioridade dos diálogos de tamanhos e da sacola. A verificação de regressão passou.

## Escopo da entrega

A sacola produz uma seleção local e exportável. Os produtos remetem para a loja oficial. A entrega é um pacote estático local e não houve publicação.
