package com.bugtracker.bug_tracker_api;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

// сделать на фронте тикающий таймер с оставшимся временем до дедлайна
// проекты с не налл временем закрытия отображаются в архиве
// сейчас отключен FlyWay(миграции)
// сейчас отключен Spring Security (файл config/SecurityConfig)
// убрать способы загрузки с диаграмм
// добавить refresh токен
// сделать создание уведомления в конце метода приглашения в проект
@SpringBootApplication
public class BugTrackerApiApplication {

	public static void main(String[] args) {
		SpringApplication.run(BugTrackerApiApplication.class, args);
	}

}
