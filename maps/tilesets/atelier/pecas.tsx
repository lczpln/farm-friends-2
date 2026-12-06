<?xml version="1.0" encoding="UTF-8"?>
<tileset version="1.10" tiledversion="1.10.2" name="pecas" tilewidth="160" tileheight="232" tilecount="166" columns="0" objectalignment="center">
 <grid orientation="orthogonal" width="1" height="1"/>
 <tile id="0">
  <properties>
   <property name="piece" value="abobora"/>
   <property name="frame" value="abobora"/>
  </properties>
  <image source="pecas/abobora.png" width="30" height="26"/>
 </tile>
 <tile id="1">
  <properties>
   <property name="piece" value="abobora"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="abobora_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="2">
  <properties>
   <property name="piece" value="abobora"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="abobora_broto"/>
  </properties>
  <image source="pecas/abobora_broto.png" width="12" height="16"/>
 </tile>
 <tile id="3">
  <properties>
   <property name="piece" value="abobora"/>
   <property name="variant" value="Rama"/>
   <property name="frame" value="abobora_rama"/>
  </properties>
  <image source="pecas/abobora_rama.png" width="26" height="22"/>
 </tile>
 <tile id="4">
  <properties>
   <property name="piece" value="abobora"/>
   <property name="variant" value="Flor"/>
   <property name="frame" value="abobora_flor"/>
  </properties>
  <image source="pecas/abobora_flor.png" width="28" height="26"/>
 </tile>
 <tile id="5">
  <properties>
   <property name="piece" value="abobora"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="abobora_maduro"/>
  </properties>
  <image source="pecas/abobora.png" width="30" height="26"/>
 </tile>
 <tile id="6">
  <properties>
   <property name="piece" value="alface"/>
   <property name="frame" value="alface"/>
  </properties>
  <image source="pecas/alface.png" width="22" height="26"/>
 </tile>
 <tile id="7">
  <properties>
   <property name="piece" value="alface"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="alface_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="8">
  <properties>
   <property name="piece" value="alface"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="alface_broto"/>
  </properties>
  <image source="pecas/alface_broto.png" width="12" height="18"/>
 </tile>
 <tile id="9">
  <properties>
   <property name="piece" value="alface"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="alface_jovem"/>
  </properties>
  <image source="pecas/alface_jovem.png" width="16" height="22"/>
 </tile>
 <tile id="10">
  <properties>
   <property name="piece" value="alface"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="alface_maduro"/>
  </properties>
  <image source="pecas/alface.png" width="22" height="26"/>
 </tile>
 <tile id="11">
  <properties>
   <property name="piece" value="amendoim"/>
   <property name="frame" value="amendoim"/>
  </properties>
  <image source="pecas/amendoim.png" width="18" height="30"/>
 </tile>
 <tile id="12">
  <properties>
   <property name="piece" value="amendoim"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="amendoim_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="13">
  <properties>
   <property name="piece" value="amendoim"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="amendoim_broto"/>
  </properties>
  <image source="pecas/amendoim_broto.png" width="10" height="16"/>
 </tile>
 <tile id="14">
  <properties>
   <property name="piece" value="amendoim"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="amendoim_jovem"/>
  </properties>
  <image source="pecas/amendoim_jovem.png" width="16" height="26"/>
 </tile>
 <tile id="15">
  <properties>
   <property name="piece" value="amendoim"/>
   <property name="variant" value="Flor"/>
   <property name="frame" value="amendoim_flor"/>
  </properties>
  <image source="pecas/amendoim_flor.png" width="18" height="28"/>
 </tile>
 <tile id="16">
  <properties>
   <property name="piece" value="amendoim"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="amendoim_maduro"/>
  </properties>
  <image source="pecas/amendoim.png" width="18" height="30"/>
 </tile>
 <tile id="17">
  <properties>
   <property name="piece" value="arbusto"/>
   <property name="frame" value="arbusto"/>
  </properties>
  <image source="pecas/arbusto.png" width="34" height="38"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="17" y="19">
    <polygon points="-1.61,-4.81 13.39,2.69 0.42,9.17 -14.58,1.67"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="18">
  <properties>
   <property name="piece" value="arvore"/>
   <property name="frame" value="arvore"/>
  </properties>
  <image source="pecas/arvore.png" width="90" height="160"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="45" y="80">
    <polygon points="-3.23,-4.86 10.44,1.98 2.58,5.9 -11.09,-0.93"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="19">
  <properties>
   <property name="piece" value="balde"/>
   <property name="frame" value="balde"/>
  </properties>
  <image source="pecas/balde.png" width="18" height="28"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="9" y="14">
    <polygon points="-0.63,-3.1 6.9,0.67 0.01,4.11 -7.51,0.35"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="20">
  <properties>
   <property name="piece" value="barril"/>
   <property name="frame" value="barril"/>
  </properties>
  <image source="pecas/barril.png" width="30" height="44"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="15" y="22">
    <polygon points="1.89,-3.97 11.43,0.8 0.01,6.5 -9.53,1.73"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="21">
  <properties>
   <property name="piece" value="batata-doce"/>
   <property name="frame" value="batata-doce"/>
  </properties>
  <image source="pecas/batata-doce.png" width="26" height="26"/>
 </tile>
 <tile id="22">
  <properties>
   <property name="piece" value="batata-doce"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="batata-doce_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="23">
  <properties>
   <property name="piece" value="batata-doce"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="batata-doce_broto"/>
  </properties>
  <image source="pecas/batata-doce_broto.png" width="10" height="16"/>
 </tile>
 <tile id="24">
  <properties>
   <property name="piece" value="batata-doce"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="batata-doce_jovem"/>
  </properties>
  <image source="pecas/batata-doce_jovem.png" width="22" height="26"/>
 </tile>
 <tile id="25">
  <properties>
   <property name="piece" value="batata-doce"/>
   <property name="variant" value="Rama"/>
   <property name="frame" value="batata-doce_rama"/>
  </properties>
  <image source="pecas/batata-doce_rama.png" width="26" height="26"/>
 </tile>
 <tile id="26">
  <properties>
   <property name="piece" value="batata-doce"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="batata-doce_maduro"/>
  </properties>
  <image source="pecas/batata-doce.png" width="26" height="26"/>
 </tile>
 <tile id="27">
  <properties>
   <property name="piece" value="batata"/>
   <property name="frame" value="batata"/>
  </properties>
  <image source="pecas/batata.png" width="22" height="34"/>
 </tile>
 <tile id="28">
  <properties>
   <property name="piece" value="batata"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="batata_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="29">
  <properties>
   <property name="piece" value="batata"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="batata_broto"/>
  </properties>
  <image source="pecas/batata_broto.png" width="12" height="18"/>
 </tile>
 <tile id="30">
  <properties>
   <property name="piece" value="batata"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="batata_jovem"/>
  </properties>
  <image source="pecas/batata_jovem.png" width="18" height="26"/>
 </tile>
 <tile id="31">
  <properties>
   <property name="piece" value="batata"/>
   <property name="variant" value="Flor"/>
   <property name="frame" value="batata_flor"/>
  </properties>
  <image source="pecas/batata_flor.png" width="20" height="30"/>
 </tile>
 <tile id="32">
  <properties>
   <property name="piece" value="batata"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="batata_maduro"/>
  </properties>
  <image source="pecas/batata.png" width="22" height="34"/>
 </tile>
 <tile id="33">
  <properties>
   <property name="piece" value="cafe"/>
   <property name="frame" value="cafe"/>
  </properties>
  <image source="pecas/cafe.png" width="22" height="44"/>
 </tile>
 <tile id="34">
  <properties>
   <property name="piece" value="cafe"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="cafe_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="35">
  <properties>
   <property name="piece" value="cafe"/>
   <property name="variant" value="Muda"/>
   <property name="frame" value="cafe_muda"/>
  </properties>
  <image source="pecas/cafe_muda.png" width="12" height="18"/>
 </tile>
 <tile id="36">
  <properties>
   <property name="piece" value="cafe"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="cafe_jovem"/>
  </properties>
  <image source="pecas/cafe_jovem.png" width="14" height="28"/>
 </tile>
 <tile id="37">
  <properties>
   <property name="piece" value="cafe"/>
   <property name="variant" value="Flor"/>
   <property name="frame" value="cafe_flor"/>
  </properties>
  <image source="pecas/cafe_flor.png" width="22" height="40"/>
 </tile>
 <tile id="38">
  <properties>
   <property name="piece" value="cafe"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="cafe_maduro"/>
  </properties>
  <image source="pecas/cafe.png" width="22" height="44"/>
 </tile>
 <tile id="39">
  <properties>
   <property name="piece" value="caixa-correio"/>
   <property name="frame" value="caixa-correio"/>
  </properties>
  <image source="pecas/caixa-correio.png" width="22" height="42"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="11" y="21">
    <polygon points="-0.25,-1.18 1.92,-0.1 0.02,0.84 -2.14,-0.24"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="40">
  <properties>
   <property name="piece" value="caixote"/>
   <property name="frame" value="caixote"/>
  </properties>
  <image source="pecas/caixote.png" width="34" height="38"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="17" y="19">
    <polygon points="-0.04,-5.43 11.51,0.35 0.04,6.08 -11.51,0.3"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="41">
  <properties>
   <property name="piece" value="cana"/>
   <property name="frame" value="cana"/>
  </properties>
  <image source="pecas/cana.png" width="30" height="66"/>
 </tile>
 <tile id="42">
  <properties>
   <property name="piece" value="cana"/>
   <property name="variant" value="Tolete"/>
   <property name="frame" value="cana_tolete"/>
  </properties>
  <image source="pecas/cana_tolete.png" width="12" height="10"/>
 </tile>
 <tile id="43">
  <properties>
   <property name="piece" value="cana"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="cana_broto"/>
  </properties>
  <image source="pecas/cana_broto.png" width="12" height="18"/>
 </tile>
 <tile id="44">
  <properties>
   <property name="piece" value="cana"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="cana_jovem"/>
  </properties>
  <image source="pecas/cana_jovem.png" width="24" height="28"/>
 </tile>
 <tile id="45">
  <properties>
   <property name="piece" value="cana"/>
   <property name="variant" value="Crescida"/>
   <property name="frame" value="cana_crescida"/>
  </properties>
  <image source="pecas/cana_crescida.png" width="28" height="46"/>
 </tile>
 <tile id="46">
  <properties>
   <property name="piece" value="cana"/>
   <property name="variant" value="Madura"/>
   <property name="frame" value="cana_madura"/>
  </properties>
  <image source="pecas/cana.png" width="30" height="66"/>
 </tile>
 <tile id="47">
  <properties>
   <property name="piece" value="casa-pedra"/>
   <property name="frame" value="casa-pedra"/>
  </properties>
  <image source="pecas/casa-pedra.png" width="158" height="212"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="79" y="106">
    <polygon points="1.42,-32.01 61.78,-1.83 -21.73,39.93 -82.1,9.75"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="48">
  <properties>
   <property name="piece" value="casa"/>
   <property name="frame" value="casa"/>
  </properties>
  <image source="pecas/casa.png" width="160" height="232"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="80" y="116">
    <polygon points="-7.81,-31.29 58.6,1.91 -17.68,40.05 -84.09,6.84"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="49">
  <properties>
   <property name="piece" value="cenoura"/>
   <property name="frame" value="cenoura"/>
  </properties>
  <image source="pecas/cenoura.png" width="18" height="36"/>
 </tile>
 <tile id="50">
  <properties>
   <property name="piece" value="cenoura"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="cenoura_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="51">
  <properties>
   <property name="piece" value="cenoura"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="cenoura_broto"/>
  </properties>
  <image source="pecas/cenoura_broto.png" width="10" height="18"/>
 </tile>
 <tile id="52">
  <properties>
   <property name="piece" value="cenoura"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="cenoura_jovem"/>
  </properties>
  <image source="pecas/cenoura_jovem.png" width="16" height="26"/>
 </tile>
 <tile id="53">
  <properties>
   <property name="piece" value="cenoura"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="cenoura_maduro"/>
  </properties>
  <image source="pecas/cenoura.png" width="18" height="36"/>
 </tile>
 <tile id="54">
  <properties>
   <property name="piece" value="cerca-canto"/>
   <property name="frame" value="cerca-canto"/>
  </properties>
  <image source="pecas/cerca-canto.png" width="54" height="34"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="27" y="17">
    <polygon points="0.55,-1.06 21.49,9.41 0,20.15 -20.94,9.68"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="55">
  <properties>
   <property name="piece" value="cerca-canto"/>
   <property name="variant" value="fundo"/>
   <property name="frame" value="cerca-canto_fundo"/>
  </properties>
  <image source="pecas/cerca-canto.png" width="54" height="34"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="27" y="17">
    <polygon points="0.55,-1.06 21.49,9.41 0,20.15 -20.94,9.68"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="56">
  <properties>
   <property name="piece" value="cerca-canto"/>
   <property name="variant" value="esquerda"/>
   <property name="frame" value="cerca-canto_esquerda"/>
  </properties>
  <image source="pecas/cerca-canto_esquerda.png" width="54" height="54"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="27" y="27">
    <polygon points="18.53,-10.45 39.86,0.22 18.37,10.97 -2.97,0.3"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="57">
  <properties>
   <property name="piece" value="cerca-canto"/>
   <property name="variant" value="frente"/>
   <property name="frame" value="cerca-canto_frente"/>
  </properties>
  <image source="pecas/cerca-canto_frente.png" width="54" height="54"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="27" y="27">
    <polygon points="0.12,-19.2 21.09,-8.72 0,1.82 -20.96,-8.66"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="58">
  <properties>
   <property name="piece" value="cerca-canto"/>
   <property name="variant" value="direita"/>
   <property name="frame" value="cerca-canto_direita"/>
  </properties>
  <image source="pecas/cerca-canto_direita.png" width="44" height="54"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="22" y="27">
    <polygon points="-17.9,-10.36 3.07,0.12 -18.38,10.84 -39.35,0.36"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="59">
  <properties>
   <property name="piece" value="cerca-curta"/>
   <property name="frame" value="cerca-curta"/>
  </properties>
  <image source="pecas/cerca-curta.png" width="36" height="44"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="18" y="22">
    <polygon points="-8.25,-6 12.7,4.48 9.18,6.24 -11.77,-4.23"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="60">
  <properties>
   <property name="piece" value="cerca-lado"/>
   <property name="frame" value="cerca-lado"/>
  </properties>
  <image source="pecas/cerca-lado.png" width="34" height="44"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="17" y="22">
    <polygon points="9.32,-5.97 12.26,-4.49 -9.19,6.23 -12.14,4.76"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="61">
  <properties>
   <property name="piece" value="cerca-lado"/>
   <property name="variant" value="desce-direita"/>
   <property name="frame" value="cerca-lado_desce-direita"/>
  </properties>
  <image source="pecas/cerca-lado_desce-direita.png" width="36" height="44"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="18" y="22">
    <polygon points="-8.25,-6 12.7,4.48 9.18,6.24 -11.77,-4.23"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="62">
  <properties>
   <property name="piece" value="cerca-lado"/>
   <property name="variant" value="desce-esquerda"/>
   <property name="frame" value="cerca-lado_desce-esquerda"/>
  </properties>
  <image source="pecas/cerca-lado.png" width="34" height="44"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="17" y="22">
    <polygon points="9.32,-5.97 12.26,-4.49 -9.19,6.23 -12.14,4.76"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="63">
  <properties>
   <property name="piece" value="cerca-quebrada"/>
   <property name="frame" value="cerca-quebrada"/>
  </properties>
  <image source="pecas/cerca-quebrada.png" width="36" height="44"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="18" y="22">
    <polygon points="-9.09,-5.93 12.07,4.65 3.58,8.89 -17.59,-1.69"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="64">
  <properties>
   <property name="piece" value="cerca"/>
   <property name="frame" value="cerca"/>
  </properties>
  <image source="pecas/cerca.png" width="42" height="50"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="21" y="25">
    <polygon points="-14.02,-8.74 17.14,6.84 13.78,8.52 -17.38,-7.06"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="65">
  <properties>
   <property name="piece" value="couve"/>
   <property name="frame" value="couve"/>
  </properties>
  <image source="pecas/couve.png" width="24" height="40"/>
 </tile>
 <tile id="66">
  <properties>
   <property name="piece" value="couve"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="couve_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="67">
  <properties>
   <property name="piece" value="couve"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="couve_broto"/>
  </properties>
  <image source="pecas/couve_broto.png" width="12" height="16"/>
 </tile>
 <tile id="68">
  <properties>
   <property name="piece" value="couve"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="couve_jovem"/>
  </properties>
  <image source="pecas/couve_jovem.png" width="20" height="24"/>
 </tile>
 <tile id="69">
  <properties>
   <property name="piece" value="couve"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="couve_maduro"/>
  </properties>
  <image source="pecas/couve.png" width="24" height="40"/>
 </tile>
 <tile id="70">
  <properties>
   <property name="piece" value="feijao"/>
   <property name="frame" value="feijao"/>
  </properties>
  <image source="pecas/feijao.png" width="22" height="34"/>
 </tile>
 <tile id="71">
  <properties>
   <property name="piece" value="feijao"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="feijao_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="72">
  <properties>
   <property name="piece" value="feijao"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="feijao_broto"/>
  </properties>
  <image source="pecas/feijao_broto.png" width="12" height="20"/>
 </tile>
 <tile id="73">
  <properties>
   <property name="piece" value="feijao"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="feijao_jovem"/>
  </properties>
  <image source="pecas/feijao_jovem.png" width="20" height="28"/>
 </tile>
 <tile id="74">
  <properties>
   <property name="piece" value="feijao"/>
   <property name="variant" value="Flor"/>
   <property name="frame" value="feijao_flor"/>
  </properties>
  <image source="pecas/feijao_flor.png" width="22" height="32"/>
 </tile>
 <tile id="75">
  <properties>
   <property name="piece" value="feijao"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="feijao_maduro"/>
  </properties>
  <image source="pecas/feijao.png" width="22" height="34"/>
 </tile>
 <tile id="76">
  <properties>
   <property name="piece" value="florzinhas"/>
   <property name="frame" value="florzinhas"/>
  </properties>
  <image source="pecas/florzinhas.png" width="10" height="14"/>
 </tile>
 <tile id="77">
  <properties>
   <property name="piece" value="florzinhas"/>
   <property name="variant" value="P"/>
   <property name="frame" value="florzinhas_p"/>
  </properties>
  <image source="pecas/florzinhas_p.png" width="6" height="10"/>
 </tile>
 <tile id="78">
  <properties>
   <property name="piece" value="florzinhas"/>
   <property name="variant" value="M"/>
   <property name="frame" value="florzinhas_m"/>
  </properties>
  <image source="pecas/florzinhas.png" width="10" height="14"/>
 </tile>
 <tile id="79">
  <properties>
   <property name="piece" value="florzinhas"/>
   <property name="variant" value="G"/>
   <property name="frame" value="florzinhas_g"/>
  </properties>
  <image source="pecas/florzinhas_g.png" width="12" height="18"/>
 </tile>
 <tile id="80">
  <properties>
   <property name="piece" value="girassol"/>
   <property name="frame" value="girassol"/>
  </properties>
  <image source="pecas/girassol.png" width="16" height="64"/>
 </tile>
 <tile id="81">
  <properties>
   <property name="piece" value="girassol"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="girassol_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="82">
  <properties>
   <property name="piece" value="girassol"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="girassol_broto"/>
  </properties>
  <image source="pecas/girassol_broto.png" width="12" height="18"/>
 </tile>
 <tile id="83">
  <properties>
   <property name="piece" value="girassol"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="girassol_jovem"/>
  </properties>
  <image source="pecas/girassol_jovem.png" width="16" height="36"/>
 </tile>
 <tile id="84">
  <properties>
   <property name="piece" value="girassol"/>
   <property name="variant" value="Botão"/>
   <property name="frame" value="girassol_botao"/>
  </properties>
  <image source="pecas/girassol_botao.png" width="16" height="52"/>
 </tile>
 <tile id="85">
  <properties>
   <property name="piece" value="girassol"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="girassol_maduro"/>
  </properties>
  <image source="pecas/girassol.png" width="16" height="64"/>
 </tile>
 <tile id="86">
  <properties>
   <property name="piece" value="gravetos"/>
   <property name="frame" value="gravetos"/>
  </properties>
  <image source="pecas/gravetos.png" width="18" height="24"/>
 </tile>
 <tile id="87">
  <properties>
   <property name="piece" value="jabuticabeira"/>
   <property name="frame" value="jabuticabeira"/>
  </properties>
  <image source="pecas/jabuticabeira.png" width="58" height="92"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="29" y="46">
    <polygon points="-3.97,-4.74 9.52,2 2.58,5.47 -10.91,-1.27"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="88">
  <properties>
   <property name="piece" value="jabuticabeira"/>
   <property name="variant" value="Muda"/>
   <property name="frame" value="jabuticabeira_muda"/>
  </properties>
  <image source="pecas/jabuticabeira_muda.png" width="24" height="42"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="12" y="21">
    <polygon points="-1.4,-1.05 2.43,0.87 0.8,1.69 -3.04,-0.23"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="89">
  <properties>
   <property name="piece" value="jabuticabeira"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="jabuticabeira_jovem"/>
  </properties>
  <image source="pecas/jabuticabeira_jovem.png" width="42" height="68"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="21" y="34">
    <polygon points="-3.76,-3.37 6.69,1.86 2.45,3.97 -8,-1.25"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="90">
  <properties>
   <property name="piece" value="jabuticabeira"/>
   <property name="variant" value="Adulta"/>
   <property name="frame" value="jabuticabeira_adulta"/>
  </properties>
  <image source="pecas/jabuticabeira_adulta.png" width="58" height="92"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="29" y="46">
    <polygon points="-4.04,-4.39 9.12,2.19 2.57,5.46 -10.59,-1.12"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="91">
  <properties>
   <property name="piece" value="jabuticabeira"/>
   <property name="variant" value="Flor"/>
   <property name="frame" value="jabuticabeira_flor"/>
  </properties>
  <image source="pecas/jabuticabeira_flor.png" width="58" height="92"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="29" y="46">
    <polygon points="-4.04,-4.39 9.12,2.19 2.57,5.46 -10.59,-1.12"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="92">
  <properties>
   <property name="piece" value="jabuticabeira"/>
   <property name="variant" value="Com fruta"/>
   <property name="frame" value="jabuticabeira_com-fruta"/>
  </properties>
  <image source="pecas/jabuticabeira_com-fruta.png" width="58" height="92"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="29" y="46">
    <polygon points="-4.04,-4.39 9.12,2.19 2.57,5.46 -10.59,-1.12"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="93">
  <properties>
   <property name="piece" value="lagoa"/>
   <property name="frame" value="lagoa"/>
  </properties>
  <image source="pecas/lagoa.png" width="72" height="28"/>
 </tile>
 <tile id="94">
  <properties>
   <property name="piece" value="laranjeira"/>
   <property name="frame" value="laranjeira"/>
  </properties>
  <image source="pecas/laranjeira.png" width="58" height="98"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="29" y="49">
    <polygon points="-3.04,-3.38 7.32,1.8 2.71,4.11 -7.65,-1.07"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="95">
  <properties>
   <property name="piece" value="laranjeira"/>
   <property name="variant" value="Muda"/>
   <property name="frame" value="laranjeira_muda"/>
  </properties>
  <image source="pecas/laranjeira_muda.png" width="26" height="44"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="13" y="22">
    <polygon points="-0.44,-1.2 3.31,0.67 1.05,1.8 -2.7,-0.07"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="96">
  <properties>
   <property name="piece" value="laranjeira"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="laranjeira_jovem"/>
  </properties>
  <image source="pecas/laranjeira_jovem.png" width="42" height="70"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="21" y="35">
    <polygon points="-3.1,-2.26 4.91,1.75 2.3,3.05 -5.71,-0.96"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="97">
  <properties>
   <property name="piece" value="laranjeira"/>
   <property name="variant" value="Adulta"/>
   <property name="frame" value="laranjeira_adulta"/>
  </properties>
  <image source="pecas/laranjeira_adulta.png" width="58" height="98"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="29" y="49">
    <polygon points="-3.04,-3.38 7.32,1.8 2.71,4.11 -7.65,-1.07"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="98">
  <properties>
   <property name="piece" value="laranjeira"/>
   <property name="variant" value="Flor"/>
   <property name="frame" value="laranjeira_flor"/>
  </properties>
  <image source="pecas/laranjeira_flor.png" width="58" height="98"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="29" y="49">
    <polygon points="-3.04,-3.38 7.32,1.8 2.71,4.11 -7.65,-1.07"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="99">
  <properties>
   <property name="piece" value="laranjeira"/>
   <property name="variant" value="Com fruta"/>
   <property name="frame" value="laranjeira_com-fruta"/>
  </properties>
  <image source="pecas/laranjeira.png" width="58" height="98"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="29" y="49">
    <polygon points="-3.04,-3.38 7.32,1.8 2.71,4.11 -7.65,-1.07"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="100">
  <properties>
   <property name="piece" value="lenha"/>
   <property name="frame" value="lenha"/>
  </properties>
  <image source="pecas/lenha.png" width="22" height="30"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="11" y="15">
    <polygon points="-0.31,-4.58 9.95,0.54 0.94,5.05 -9.32,-0.08"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="101">
  <properties>
   <property name="piece" value="mandioca"/>
   <property name="frame" value="mandioca"/>
  </properties>
  <image source="pecas/mandioca.png" width="26" height="60"/>
 </tile>
 <tile id="102">
  <properties>
   <property name="piece" value="mandioca"/>
   <property name="variant" value="Maniva"/>
   <property name="frame" value="mandioca_maniva"/>
  </properties>
  <image source="pecas/mandioca_maniva.png" width="12" height="14"/>
 </tile>
 <tile id="103">
  <properties>
   <property name="piece" value="mandioca"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="mandioca_broto"/>
  </properties>
  <image source="pecas/mandioca_broto.png" width="12" height="20"/>
 </tile>
 <tile id="104">
  <properties>
   <property name="piece" value="mandioca"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="mandioca_jovem"/>
  </properties>
  <image source="pecas/mandioca_jovem.png" width="18" height="32"/>
 </tile>
 <tile id="105">
  <properties>
   <property name="piece" value="mandioca"/>
   <property name="variant" value="Crescida"/>
   <property name="frame" value="mandioca_crescida"/>
  </properties>
  <image source="pecas/mandioca_crescida.png" width="24" height="48"/>
 </tile>
 <tile id="106">
  <properties>
   <property name="piece" value="mandioca"/>
   <property name="variant" value="Madura"/>
   <property name="frame" value="mandioca_madura"/>
  </properties>
  <image source="pecas/mandioca.png" width="26" height="60"/>
 </tile>
 <tile id="107">
  <properties>
   <property name="piece" value="mangueira"/>
   <property name="frame" value="mangueira"/>
  </properties>
  <image source="pecas/mangueira.png" width="68" height="108"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="34" y="54">
    <polygon points="-3.09,-3.84 8.62,2.01 2.62,5.01 -9.09,-0.85"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="108">
  <properties>
   <property name="piece" value="mangueira"/>
   <property name="variant" value="Muda"/>
   <property name="frame" value="mangueira_muda"/>
  </properties>
  <image source="pecas/mangueira_muda.png" width="26" height="48"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="13" y="24">
    <polygon points="-1.69,-0.95 2.62,1.2 1.06,1.98 -3.24,-0.17"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="109">
  <properties>
   <property name="piece" value="mangueira"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="mangueira_jovem"/>
  </properties>
  <image source="pecas/mangueira_jovem.png" width="46" height="76"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="23" y="38">
    <polygon points="-2.89,-2.93 6.34,1.69 2.46,3.63 -6.77,-0.99"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="110">
  <properties>
   <property name="piece" value="mangueira"/>
   <property name="variant" value="Adulta"/>
   <property name="frame" value="mangueira_adulta"/>
  </properties>
  <image source="pecas/mangueira_adulta.png" width="68" height="108"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="34" y="54">
    <polygon points="-3.09,-3.84 8.62,2.01 2.62,5.01 -9.09,-0.85"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="111">
  <properties>
   <property name="piece" value="mangueira"/>
   <property name="variant" value="Flor"/>
   <property name="frame" value="mangueira_flor"/>
  </properties>
  <image source="pecas/mangueira_flor.png" width="68" height="108"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="34" y="54">
    <polygon points="-3.09,-3.84 8.62,2.01 2.62,5.01 -9.09,-0.85"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="112">
  <properties>
   <property name="piece" value="mangueira"/>
   <property name="variant" value="Com fruta"/>
   <property name="frame" value="mangueira_com-fruta"/>
  </properties>
  <image source="pecas/mangueira.png" width="68" height="108"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="34" y="54">
    <polygon points="-3.09,-3.84 8.62,2.01 2.62,5.01 -9.09,-0.85"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="113">
  <properties>
   <property name="piece" value="mato"/>
   <property name="frame" value="mato"/>
  </properties>
  <image source="pecas/mato.png" width="18" height="28"/>
 </tile>
 <tile id="114">
  <properties>
   <property name="piece" value="melancia"/>
   <property name="frame" value="melancia"/>
  </properties>
  <image source="pecas/melancia.png" width="30" height="24"/>
 </tile>
 <tile id="115">
  <properties>
   <property name="piece" value="melancia"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="melancia_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="116">
  <properties>
   <property name="piece" value="melancia"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="melancia_broto"/>
  </properties>
  <image source="pecas/melancia_broto.png" width="12" height="16"/>
 </tile>
 <tile id="117">
  <properties>
   <property name="piece" value="melancia"/>
   <property name="variant" value="Rama"/>
   <property name="frame" value="melancia_rama"/>
  </properties>
  <image source="pecas/melancia_rama.png" width="22" height="20"/>
 </tile>
 <tile id="118">
  <properties>
   <property name="piece" value="melancia"/>
   <property name="variant" value="Flor"/>
   <property name="frame" value="melancia_flor"/>
  </properties>
  <image source="pecas/melancia_flor.png" width="26" height="22"/>
 </tile>
 <tile id="119">
  <properties>
   <property name="piece" value="melancia"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="melancia_maduro"/>
  </properties>
  <image source="pecas/melancia.png" width="30" height="24"/>
 </tile>
 <tile id="120">
  <properties>
   <property name="piece" value="milho"/>
   <property name="frame" value="milho"/>
  </properties>
  <image source="pecas/milho.png" width="22" height="66"/>
 </tile>
 <tile id="121">
  <properties>
   <property name="piece" value="milho"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="milho_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="122">
  <properties>
   <property name="piece" value="milho"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="milho_broto"/>
  </properties>
  <image source="pecas/milho_broto.png" width="10" height="16"/>
 </tile>
 <tile id="123">
  <properties>
   <property name="piece" value="milho"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="milho_jovem"/>
  </properties>
  <image source="pecas/milho_jovem.png" width="16" height="30"/>
 </tile>
 <tile id="124">
  <properties>
   <property name="piece" value="milho"/>
   <property name="variant" value="Pendao"/>
   <property name="frame" value="milho_pendao"/>
  </properties>
  <image source="pecas/milho_pendao.png" width="22" height="62"/>
 </tile>
 <tile id="125">
  <properties>
   <property name="piece" value="milho"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="milho_maduro"/>
  </properties>
  <image source="pecas/milho.png" width="22" height="66"/>
 </tile>
 <tile id="126">
  <properties>
   <property name="piece" value="morango"/>
   <property name="frame" value="morango"/>
  </properties>
  <image source="pecas/morango.png" width="22" height="28"/>
 </tile>
 <tile id="127">
  <properties>
   <property name="piece" value="morango"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="morango_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="128">
  <properties>
   <property name="piece" value="morango"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="morango_broto"/>
  </properties>
  <image source="pecas/morango_broto.png" width="10" height="16"/>
 </tile>
 <tile id="129">
  <properties>
   <property name="piece" value="morango"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="morango_jovem"/>
  </properties>
  <image source="pecas/morango_jovem.png" width="18" height="24"/>
 </tile>
 <tile id="130">
  <properties>
   <property name="piece" value="morango"/>
   <property name="variant" value="Flor"/>
   <property name="frame" value="morango_flor"/>
  </properties>
  <image source="pecas/morango_flor.png" width="20" height="26"/>
 </tile>
 <tile id="131">
  <properties>
   <property name="piece" value="morango"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="morango_maduro"/>
  </properties>
  <image source="pecas/morango.png" width="22" height="28"/>
 </tile>
 <tile id="132">
  <properties>
   <property name="piece" value="parreira"/>
   <property name="frame" value="parreira"/>
  </properties>
  <image source="pecas/parreira.png" width="36" height="64"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="18" y="32">
    <polygon points="-7.44,-4.95 10.19,3.86 7.77,5.07 -9.86,-3.74"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="133">
  <properties>
   <property name="piece" value="parreira"/>
   <property name="variant" value="Muda"/>
   <property name="frame" value="parreira_muda"/>
  </properties>
  <image source="pecas/parreira_muda.png" width="36" height="56"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="18" y="28">
    <polygon points="-7.44,-4.95 10.19,3.86 7.77,5.07 -9.85,-3.74"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="134">
  <properties>
   <property name="piece" value="parreira"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="parreira_jovem"/>
  </properties>
  <image source="pecas/parreira_jovem.png" width="36" height="64"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="18" y="32">
    <polygon points="-7.44,-4.99 10.19,3.83 7.77,5.04 -9.86,-3.78"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="135">
  <properties>
   <property name="piece" value="parreira"/>
   <property name="variant" value="Adulta"/>
   <property name="frame" value="parreira_adulta"/>
  </properties>
  <image source="pecas/parreira_adulta.png" width="36" height="64"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="18" y="32">
    <polygon points="-7.44,-4.95 10.19,3.86 7.77,5.07 -9.86,-3.74"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="136">
  <properties>
   <property name="piece" value="parreira"/>
   <property name="variant" value="Com uva"/>
   <property name="frame" value="parreira_com-uva"/>
  </properties>
  <image source="pecas/parreira.png" width="36" height="64"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="18" y="32">
    <polygon points="-7.44,-4.95 10.19,3.86 7.77,5.07 -9.86,-3.74"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="137">
  <properties>
   <property name="piece" value="pedrinhas"/>
   <property name="frame" value="pedrinhas"/>
  </properties>
  <image source="pecas/pedrinhas.png" width="10" height="12"/>
 </tile>
 <tile id="138">
  <properties>
   <property name="piece" value="pedrinhas"/>
   <property name="variant" value="P"/>
   <property name="frame" value="pedrinhas_p"/>
  </properties>
  <image source="pecas/pedrinhas_p.png" width="6" height="8"/>
 </tile>
 <tile id="139">
  <properties>
   <property name="piece" value="pedrinhas"/>
   <property name="variant" value="M"/>
   <property name="frame" value="pedrinhas_m"/>
  </properties>
  <image source="pecas/pedrinhas.png" width="10" height="12"/>
 </tile>
 <tile id="140">
  <properties>
   <property name="piece" value="pedrinhas"/>
   <property name="variant" value="G"/>
   <property name="frame" value="pedrinhas_g"/>
  </properties>
  <image source="pecas/pedrinhas_g.png" width="14" height="16"/>
 </tile>
 <tile id="141">
  <properties>
   <property name="piece" value="pinheiro"/>
   <property name="frame" value="pinheiro"/>
  </properties>
  <image source="pecas/pinheiro.png" width="54" height="166"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="27" y="83">
    <polygon points="-3.4,-3.26 7.08,1.98 2.59,4.23 -7.89,-1.01"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="142">
  <properties>
   <property name="piece" value="placa"/>
   <property name="frame" value="placa"/>
  </properties>
  <image source="pecas/placa.png" width="24" height="46"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="12" y="23">
    <polygon points="-5.31,-2.66 5.86,2.93 4.93,3.39 -6.24,-2.2"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="143">
  <properties>
   <property name="piece" value="poco"/>
   <property name="frame" value="poco"/>
  </properties>
  <image source="pecas/poco.png" width="72" height="116"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="36" y="58">
    <polygon points="-0.12,-10.04 23.48,1.76 0,13.5 -23.6,1.7"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="144">
  <properties>
   <property name="piece" value="porteira"/>
   <property name="frame" value="porteira"/>
  </properties>
  <image source="pecas/porteira.png" width="38" height="48"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="19" y="24">
    <polygon points="-9.54,-6.25 12.39,4.71 9.21,6.3 -12.73,-4.66"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="145">
  <properties>
   <property name="piece" value="rabanete"/>
   <property name="frame" value="rabanete"/>
  </properties>
  <image source="pecas/rabanete.png" width="20" height="32"/>
 </tile>
 <tile id="146">
  <properties>
   <property name="piece" value="rabanete"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="rabanete_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="147">
  <properties>
   <property name="piece" value="rabanete"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="rabanete_broto"/>
  </properties>
  <image source="pecas/rabanete_broto.png" width="14" height="18"/>
 </tile>
 <tile id="148">
  <properties>
   <property name="piece" value="rabanete"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="rabanete_jovem"/>
  </properties>
  <image source="pecas/rabanete_jovem.png" width="18" height="24"/>
 </tile>
 <tile id="149">
  <properties>
   <property name="piece" value="rabanete"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="rabanete_maduro"/>
  </properties>
  <image source="pecas/rabanete.png" width="20" height="32"/>
 </tile>
 <tile id="150">
  <properties>
   <property name="piece" value="rocha"/>
   <property name="frame" value="rocha"/>
  </properties>
  <image source="pecas/rocha.png" width="18" height="16"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="9" y="8">
    <polygon points="-1.19,-3.24 5.82,0.26 -0.35,3.34 -7.36,-0.16"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="151">
  <properties>
   <property name="piece" value="rocha"/>
   <property name="variant" value="Pequena"/>
   <property name="frame" value="rocha_pequena"/>
  </properties>
  <image source="pecas/rocha.png" width="18" height="16"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="9" y="8">
    <polygon points="-1.19,-3.24 5.82,0.26 -0.35,3.34 -7.36,-0.16"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="152">
  <properties>
   <property name="piece" value="rocha"/>
   <property name="variant" value="Grande"/>
   <property name="frame" value="rocha_grande"/>
  </properties>
  <image source="pecas/rocha_grande.png" width="20" height="24"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="10" y="12">
    <polygon points="-3.92,-0.49 5.95,4.44 2.12,6.35 -7.75,1.42"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="153">
  <properties>
   <property name="piece" value="rochedo"/>
   <property name="frame" value="rochedo"/>
  </properties>
  <image source="pecas/rochedo.png" width="44" height="56"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="22" y="28">
    <polygon points="-15.55,-6.66 13.25,7.74 1.24,13.75 -27.56,-0.65"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="154">
  <properties>
   <property name="piece" value="toco"/>
   <property name="frame" value="toco"/>
  </properties>
  <image source="pecas/toco.png" width="20" height="22"/>
  <objectgroup draworder="index">
   <object id="1" name="pegada" x="10" y="11">
    <polygon points="0.34,-5.44 12.09,0.44 2.46,5.25 -9.29,-0.62"/>
   </object>
  </objectgroup>
 </tile>
 <tile id="155">
  <properties>
   <property name="piece" value="tomate"/>
   <property name="frame" value="tomate"/>
  </properties>
  <image source="pecas/tomate.png" width="18" height="46"/>
 </tile>
 <tile id="156">
  <properties>
   <property name="piece" value="tomate"/>
   <property name="variant" value="Semente"/>
   <property name="frame" value="tomate_semente"/>
  </properties>
  <image source="pecas/abobora_semente.png" width="10" height="6"/>
 </tile>
 <tile id="157">
  <properties>
   <property name="piece" value="tomate"/>
   <property name="variant" value="Broto"/>
   <property name="frame" value="tomate_broto"/>
  </properties>
  <image source="pecas/milho_broto.png" width="10" height="16"/>
 </tile>
 <tile id="158">
  <properties>
   <property name="piece" value="tomate"/>
   <property name="variant" value="Jovem"/>
   <property name="frame" value="tomate_jovem"/>
  </properties>
  <image source="pecas/tomate_jovem.png" width="14" height="22"/>
 </tile>
 <tile id="159">
  <properties>
   <property name="piece" value="tomate"/>
   <property name="variant" value="Flor"/>
   <property name="frame" value="tomate_flor"/>
  </properties>
  <image source="pecas/tomate_flor.png" width="18" height="44"/>
 </tile>
 <tile id="160">
  <properties>
   <property name="piece" value="tomate"/>
   <property name="variant" value="Verde"/>
   <property name="frame" value="tomate_verde"/>
  </properties>
  <image source="pecas/tomate_verde.png" width="18" height="46"/>
 </tile>
 <tile id="161">
  <properties>
   <property name="piece" value="tomate"/>
   <property name="variant" value="Maduro"/>
   <property name="frame" value="tomate_maduro"/>
  </properties>
  <image source="pecas/tomate.png" width="18" height="46"/>
 </tile>
 <tile id="162">
  <properties>
   <property name="piece" value="tufo"/>
   <property name="frame" value="tufo"/>
  </properties>
  <image source="pecas/tufo.png" width="10" height="14"/>
 </tile>
 <tile id="163">
  <properties>
   <property name="piece" value="tufo"/>
   <property name="variant" value="P"/>
   <property name="frame" value="tufo_p"/>
  </properties>
  <image source="pecas/tufo_p.png" width="8" height="10"/>
 </tile>
 <tile id="164">
  <properties>
   <property name="piece" value="tufo"/>
   <property name="variant" value="M"/>
   <property name="frame" value="tufo_m"/>
  </properties>
  <image source="pecas/tufo.png" width="10" height="14"/>
 </tile>
 <tile id="165">
  <properties>
   <property name="piece" value="tufo"/>
   <property name="variant" value="G"/>
   <property name="frame" value="tufo_g"/>
  </properties>
  <image source="pecas/tufo_g.png" width="14" height="18"/>
 </tile>
</tileset>
