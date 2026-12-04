/*
  LISTA DE MODELOS DO CARROSSEL
  Para adicionar um modelo, copie um bloco { ... } abaixo, cole no fim da lista e troque os dados.

  Campos:
    type         "cenario" ou "objeto"  (muda o enquadramento da câmera e a velocidade de rotação)
    title        nome que aparece no carrossel
    description  texto curto sobre o modelo
    file         caminho do arquivo .glb dentro da pasta models/
    tools        lista de ferramentas usadas (opcional)
    size         (opcional) tamanho do modelo na cena; o padrão é 4 para objeto e 10 para cenário
*/
export const MODELS = [
  {
    type: "cenario",
    title: "Desktop",
    description: "Explique em uma ou duas frases o que é este cenário e o que você fez nele.",
    file: "models/juntando tudo 5.5.glb",
    tools: ["Blender", "Image Texture", "Procedural Nodes"],
  },
  {
    type: "objeto",
    title: "Modelo Humano",
    description: "Explique em uma ou duas frases o que é este objeto e como foi modelado.",
    file: "models/Modelo_Humano_Portifolio.glb",
    tools: ["Blender"],
  },
  /*
  {
    type: "cenario",
    title: "Nome do cenário 2",
    description: "Explique em uma ou duas frases o que é este cenário e o que você fez nele.",
    file: "models/cenario-2.glb",
    tools: ["Blender"],
  },

  {
    type: "objeto",
    title: "Nome do objeto 2",
    description: "Explique em uma ou duas frases o que é este objeto e como foi modelado.",
    file: "models/objeto-2.glb",
    tools: ["Blender"],
  },
  */
];

