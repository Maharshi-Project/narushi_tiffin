package com.narushi;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.zaxxer.hikari.HikariDataSource;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.ApplicationContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.filter.ForwardedHeaderFilter;

/** The production profile (application-prod.yml, ADR 0009). */
@ActiveProfiles("prod")
class ProductionProfileTests extends IntegrationTest {

    @Autowired
    DataSource dataSource;

    @Autowired
    ApplicationContext context;

    @Test
    void apiDescriptionIsNotPublished() throws Exception {
        for (String path : new String[] {"/v3/api-docs", "/swagger-ui.html", "/swagger-ui/index.html"}) {
            var response = mvc.perform(get(path)).andReturn().getResponse();
            assertThat(response.getStatus()).as(path).isNotEqualTo(200);
            assertThat(response.getContentAsString()).as(path).doesNotContain("openapi");
        }
    }

    @Test
    void usesASmallConnectionPoolForSupabaseFree() {
        assertThat(((HikariDataSource) dataSource).getMaximumPoolSize()).isEqualTo(5);
    }

    @Test
    void trustsTheReverseProxysForwardedHeaders() {
        assertThat(context.getBeansOfType(FilterRegistrationBean.class).values())
                .anyMatch(bean -> bean.getFilter() instanceof ForwardedHeaderFilter);
    }
}
