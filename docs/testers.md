# What testers told us

Two people, both of whom we know. Neither is a customer.

## A developer

On 23 Dec 2026 we asked @edgadafi, a developer we know, to try the pages. They aren't a customer, and they aren't neutral either: they contribute code to another open source project of ours and use it in their own product. They answered in writing, in Spanish, and said we could quote them by name. The translation is ours; their words are below.

- **Would you bill with it?** "Yes, I would consider it for international USDC payments from recurring customers: removing the memo removes operating errors, and blocking account changes in email threads goes after a real risk."
- **Has an invoice's account ever been changed on you?** "I don't remember one; if they change the account, they say so at the start of the process."

What they found confusing, and what we did:

| They said | Now |
| --- | --- |
| The perfect forgery matches its address, which can make people "think the filter failed" | The page says why it matches, and what to do on a first payment |
| It isn't obvious "who pays the gas of the collect", or why anyone else would send it | The pages say that the wallet that signs pays the fee, usually the business's |
| The filter "depends on checking the business's website or calling" the first time | The website goes on the invoice and the page asks it alone. The customer only says whether they knew it |
| Setting up SEP-1 on their own domain is "a high barrier" for a small business or a freelancer | Still true: it is one line in a file, but it may need help. The page gives the line, checks that it works and says it's optional. Since 28 December there is a way with nothing to set up: [a code read on a call](how-it-works.md#the-code-for-a-call). They haven't tried it |

<details>
<summary>Their words, in Spanish</summary>

> **¿Qué no entendiste?** Para un cliente no técnico hay dos fricciones:
>
> - "Make a perfect forgery" sí coincide en dirección puede confundir al principio y hacer pensar que el filtro falló, hasta que queda claro que la primera vez depende de verificar el sitio web del negocio o llamar.
> - "Pay before its contract exists" y "anyone can send the collect" suenan raros, no queda obvio quién paga el gas del cobro ni por qué alguien externo querría ejecutarlo. Además, pedir que una pyme o freelancer configure SEP-1 en su dominio es una barrera alta.
>
> **¿Cobrarías con ella? ¿Por qué?** Sí la consideraría para cobros internacionales en USDC a clientes recurrentes: eliminar el memo quita errores operativos y bloquear cambios de cuenta en hilos de correo ataca un riesgo real.
>
> **¿Te han cambiado la cuenta de una factura, o a alguien que conozcas?** No recuerdo, si cambian la cuenta avisan al iniciar el proceso.

</details>

## Someone in the industrial sector

On 24 Dec 2026 Aldo Hernández, from KINEOS, who works in the industrial sector, made our example invoice and [paid it](https://stellar.expert/explorer/testnet/tx/8d7202bcbadcf79162f54add09f4c5f491c27d554c292482b1f7ec5ebd465d39): 100 testnet XLM, with the page's own test wallet. He is not a customer. He has previously contributed to security testing of another of our open-source projects, and we have discussed a potential joint experiment after this event. His feedback on Memoless is based on his hands-on experience using the application on testnet. He wrote in Spanish and said we could quote him by name. The translation is ours; his words are below.

- **Would you use it?** "Because of our work in the industrial sector, the problem of protecting payments to suppliers seems very relevant to me. I would consider using a tool like this, especially for important payments, if it could be integrated with the payment methods and invoicing systems we normally use."

| What stopped him | Now |
| --- | --- |
| He had to press "Make the invoice" three times before he saw it | The invoice was there from the first press, off the screen on a phone. Now the page goes to it, and pressing again doesn't make another one |
| He tried to pay before making the test wallet | One line at the top of the Pay box always says what comes next |
| It has to work with the payment methods and invoicing systems his company already uses | Half of it, since 28 December: the form [opens the XML](how-it-works.md#from-your-invoicing-system) that invoicing systems export in Mexico and in Europe. It still doesn't connect to any system, or to other ways of paying. [He tried it that day](#he-came-back-to-open-an-xml) |
| Any business owner should be able to use it "without needing to understand blockchain or cryptocurrencies" | Still true: outside the test wallet, you need a Stellar wallet |

<details>
<summary>His words, in Spanish</summary>

> Ya hice toda la prueba y conseguí pagar la factura de 100 XLM.
>
> Me trabé en dos puntos: tuve que presionar tres veces «Make the invoice» para que apareciera la factura y después intenté pagar sin darme cuenta de que primero debía generar la wallet de prueba. Creo que ayudaría mostrar más claramente qué está procesando el sistema y cuál es la siguiente acción.
>
> Por nuestra actividad en el sector industrial, el problema de proteger los pagos a proveedores me parece muy relevante. Sí consideraría utilizar una herramienta así, especialmente para pagos importantes, si pudiera integrarse con los medios de pago y sistemas de facturación que utilizamos habitualmente.
>
> Me gustó mucho que puedas compartir la factura y el comprobante por WhatsApp. También creo que tienes una oportunidad importante si consigues que cualquier empresario pueda utilizarlo sin necesidad de entender blockchain ni criptomonedas.

</details>

### He came back to open an XML

On 28 Dec 2026 he opened two invoice files in the form: our own sample, in US dollars, and a made-up CFDI 4.0 for 11,600 Mexican pesos. In both, it read the business, the customer, the number, what it's for, the amount and the currency. He didn't have a real company's file at hand, so that is still untested. He said we could quote him if we made clear how far his tests went.

- **What he liked:** with Mexican pesos, "it didn't wrongly carry the amount over to USDC. It left the field empty and asked for the amount agreed. It's a good economic safety decision."
- **Where he sees it:** "I see potential in it for payments to suppliers, especially international ones."

| He asks for | Now |
| --- | --- |
| The original amount in pesos next to the same in USDC, with the exchange rate, the subtotal, the VAT and a reference to the original CFDI, to match the books | A small part. The invoice keeps the CFDI's own number (series and folio), and the form shows the original amount when it opens the file. The invoice doesn't carry that amount, the rate, the subtotal or the VAT |
| The pages in Spanish, for Mexico | Not done. They are only in English |

<details>
<summary>His words, in Spanish</summary>

> […] acabo de realizar dos pruebas de Memoless: una con tu ejemplo incorporado en USD y otra con un XML sintético CFDI 4.0 mexicano por $11,600 MXN.
>
> En ambas, la importación funcionó correctamente. Reconoció el proveedor, cliente, número de factura, concepto, importe y moneda.
>
> Me gustó especialmente que, al detectar pesos mexicanos, no trasladó incorrectamente el importe a USDC. Dejó el campo vacío y solicitó introducir el importe acordado. Es una buena decisión de seguridad económica.
>
> Desde mi perspectiva empresarial, sería muy útil mostrar el importe original en MXN junto con su equivalente en USDC, incluyendo el tipo de cambio, subtotal, IVA y una referencia al CFDI original para facilitar la conciliación contable.
>
> También considero importante incorporar el español para facilitar su adopción en México.
>
> Le veo potencial para pagos a proveedores, especialmente internacionales.
>
> Por ahora utilicé una factura sintética porque no tenía disponible un XML empresarial real. Todavía queda pendiente esa validación.

</details>
