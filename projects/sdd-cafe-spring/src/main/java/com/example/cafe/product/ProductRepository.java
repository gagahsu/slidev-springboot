package com.example.cafe.product;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ProductRepository extends JpaRepository<Product, Long> {

    /** 供應中的品項；分類依「咖啡、茶飲、甜點、輕食」，同分類依 sort_order（spec §5）。 */
    @Query("""
            select p from Product p
            where p.available = 1
            order by case p.category
                       when '咖啡' then 1
                       when '茶飲' then 2
                       when '甜點' then 3
                       when '輕食' then 4
                       else 5
                     end,
                     p.sortOrder
            """)
    List<Product> findMenu();
}
