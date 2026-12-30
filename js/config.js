/* Configuração central da Fóton: mude aqui e o site inteiro acompanha.
   Para onde vão os botões de contato (inclusive os dos planos) = campo "atendimento":
     'instagram' -> conversa do Instagram no celular, perfil no computador (usa o campo instagram)
     'whatsapp'  -> como era antes: WhatsApp com a mensagem pronta (usa whatsapp e whatsappExibicao)
   VOLTAR AO WHATSAPP: preencha whatsapp e whatsappExibicao, troque atendimento para 'whatsapp' e rode node tools/build.mjs. */
window.FOTON = {
  nome: 'Fóton Publicidade',
  atendimento: 'instagram',              // 'instagram' ou 'whatsapp'
  whatsapp: '',                          // só números, com DDI 55 e DDD
  whatsappExibicao: '',                  // ex.: (34) 99999-0000
  whatsappMensagem: 'Olá, Fóton! Quero atrair mais clientes.',
  email: 'agenciafoton1@gmail.com',
  instagram: 'https://www.instagram.com/agenciafoton1/', // ex.: https://instagram.com/fotonpublicidade (vazio = esconde os links do Instagram)
  endereco: '',                          // ex.: Rua Tal, 123, Centro, Frutal-MG (vazio = não aparece)
  cnpj: '',                              // ex.: 00.000.000/0001-00 (vazio = não aparece)
  fotosNegocios: false,                  // true mostra a faixa de fotos (coloque salao.jpg, oficina.jpg e loja.jpg em img/lp/)
  blog: false,                           // true volta a publicar /blog e /glossario (os artigos continuam no painel)
  site: 'https://foton.onrender.com',    // endereço final (usado no SEO)
};
