define([], () => {
  'use strict';

  class PageModule {

    // Data Model Base64
    buildDMBase64() {

      const xmlPayload = `<dataModel xmlns="http://xmlns.oracle.com/oxp/xmlp"
           version="2.0"
           defaultDataSourceRef="ApplicationDB_FSCM">

  <description>DynamicDM</description>

  <dataSets>
    <dataSet name="Q1" type="simple">
      <sql dataSourceRef="ApplicationDB_FSCM">
        <![CDATA[
          SELECT 
    PO_HEADER_ID,
    BILLTO_BU_ID,
    SOLDTO_LE_ID,
    AGING_PERIOD_DAYS
FROM po_headers_all
WHERE ROWNUM <= 50
        ]]>
      </sql>
    </dataSet>
  </dataSets>

  <output rootName="DATA_DS">
    <nodeList name="Q1"/>
  </output>

</dataModel>`;

      return btoa(unescape(encodeURIComponent(xmlPayload)));
    }

    // Report Base64
    buildReportBase64() {

      const reportXml = `<?xml version="1.0" encoding="UTF-8"?> 

<report xmlns="http://xmlns.oracle.com/oxp/xmlp" 

xmlns:xsd="http://www.w3.org/2001/XMLSchema" 

           version="2.0" 

           dataModel="true" > 

<dataModel url="/Custom/Temp/BIP_Datamodel.xdm"/>  

<description>Report</description> 

<templates default="123">

        <template label="123" url="123.xpt" type="xpt" outputFormat="analyze,html,pdf,rtf,xlsx,pptx,csv,xml" defaultFormat="xml" locale="en_IN" active="true" viewOnline="true"/> 

    </templates> 

</report> `;

      return btoa(unescape(encodeURIComponent(reportXml)));
    }
  }

  return PageModule;
});