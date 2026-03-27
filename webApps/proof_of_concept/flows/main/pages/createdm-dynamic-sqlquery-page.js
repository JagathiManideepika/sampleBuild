define([], () => {
  'use strict';

  class PageModule {

    //Build XML + Convert to Base64
    buildDMBase64(sqlQuery) {

      const xmlPayload = `<dataModel xmlns="http://xmlns.oracle.com/oxp/xmlp"
           version="2.0"
           defaultDataSourceRef="ApplicationDB_FSCM">

  <description>DynamicDM</description>

  <dataSets>
    <dataSet name="Q1" type="simple">
      <sql dataSourceRef="ApplicationDB_FSCM">
        <![CDATA[
          ${sqlQuery}
        ]]>
      </sql>
    </dataSet>
  </dataSets>

  <output rootName="DATA_DS">
    <nodeList name="Q1"/>
  </output>

</dataModel>`;

      // Convert XML → Base64 safely
      return btoa(unescape(encodeURIComponent(xmlPayload)));
    }
  }

  return PageModule;
});